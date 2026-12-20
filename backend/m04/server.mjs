import { initialize, tick, participantsChanged } from "./duty.mjs";
import { advance } from "./engine.mjs";
import { inRegion } from "./world.mjs";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath, pathToFileURL } from "node:url";
import { WebSocketServer } from "ws";
import {
  active,
  publicPlace,
  publicProfiles,
  assignProfile,
  refill,
  check,
  scale,
  dir,
  line,
  fresh,
  uuid,
  atlas,
  norm,
  poi,
} from "./world.mjs";
import { createSessions, makePIN, verifyPIN } from "./sessions.mjs";
import { createAccess, configuredPasscode, origin } from "./access.mjs";
export { migrate } from "./sessions.mjs";
import { createSocial } from "./social.mjs";
import { createHmac } from "node:crypto";
import { createPhotos, sendPicture } from "./places_photos.mjs";
import { createCameras } from "./cameras.mjs";
import { watch, hits, gatePhoto, saveHit } from "./anpr.mjs";
import { preserve, archive, recording, stream, saveFrame } from "./dvr.mjs";
import { view as engineView, command, reconsider } from "./engine.mjs";
const ui = fileURLToPath(new URL("../../frontend/m04/", import.meta.url));
const require = createRequire(import.meta.url);
const scenes = require("../../frontend/assets/scenes.js");
const media = new Map([
  ["/department.png", [ui + "department.png", "image/png"]],
  ["/coast.json", [ui + "coast.json", "application/json"]],
  [
    "/districts.json",
    [path.resolve(ui, "../../engine/districts.json"), "application/json"],
  ],
  ...["css", "js"].map((ext) => [
    "/vendor/leaflet." + ext,
    [
      require.resolve("leaflet/dist/leaflet." + ext),
      ext === "js" ? "text/javascript" : "text/css",
    ],
  ]),
  ...["office.png", ...Object.values(scenes).map((x) => x.file)].map((name) => [
    "/assets/" + name,
    [path.resolve(ui, "../assets", name), "image/" + name.split(".").pop()],
  ]),
  ...fs
    .readdirSync(ui + "fonts")
    .filter((name) => name.endsWith(".woff2"))
    .map((name) => ["/fonts/" + name, [ui + "fonts/" + name, "font/woff2"]]),
]);
const banned = new Set(
  "truth_seeds selectedSeedId seed_documents seed_interviews_overrides valid_culprit_aliases charge_keywords prosecutor_validation unlock_condition required_anchor contaminatedTopics exact_span_text twist choices_private server_truth culprit hidden_evidence_anchors matchedAnchorId is_red_herring win_chain outcomes".split(
    " ",
  ),
);
export function encode(x) {
  return JSON.stringify(x, (k, v) => {
    if (banned.has(k)) throw new Error("Rejected private payload");
    return v;
  });
}
export function createServer(
  folder = path.join(dir, "sessions"),
  providers = {},
) {
  const legacy =
    providers.legacyRoot ??
    (path.basename(folder) === "sessions" ? path.dirname(folder) : null);
  const sessions = createSessions(folder, legacy);
  const access = createAccess(
    folder,
    providers.accessPasscode ?? configuredPasscode(),
  );
  const { load } = sessions;
  const social = createSocial();
  const cameras = createCameras(providers);
  const photo = createPhotos(providers);
  const mediaProof = (p, url) =>
    createHmac("sha256", p.token).update(url).digest("hex");
  function credit(pic) {
    return pic?.license?.includes("M04")
      ? { ...pic, author: "", license: "" }
      : pic;
  }
  function cleanPoint(x) {
    return x.photo ? { ...x, photo: credit(x.photo) } : x;
  }
  function view(s, p) {
    const state = social.decorateState(s, engineView(s, p));
    state.sessionId = s.campaignId;
    state.session = sessions.meta(s);
    for (const c of state.cases) {
      if (s.duty) c.locations = c.locations.map(cleanPoint);
      const history = s.cases.find((x) => x.id === c.id).history;
      for (const doc of c.documents)
        if (doc.template === "monitoring")
          doc.capture = history.find((d) => d.doc_id === doc.id)?.capture;
    }
    return state;
  }
  const live = new Map();
  const ticker = setInterval(() => {
    const wall = Date.now();
    for (const [room, last] of live) {
      const ms = Math.floor((wall - last) / 1000) * 1000;
      if (ms < 1000) continue;
      try {
        const s = structuredClone(room.s);
        if (tick(s, ms, wall, advance)) commit(room, s);
        else if (!s.clock.pausedBy) {
          room.s.clock = s.clock;
          for (const client of room.clients.keys())
            if (client.readyState === 1)
              client.send(
                encode({
                  type: "clock",
                  sessionId: s.campaignId,
                  clock: s.clock,
                  wall,
                }),
              );
        }
        live.set(room, last + ms);
      } catch {
        console.error("M04 • Nie udało się zsynchronizować zegara.");
      }
    }
  }, 1000).unref();
  function commit(r, s) {
    const trip = s.trip?.id !== r.s?.trip?.id ? s.trip : null;
    if (s.duty) participantsChanged(s);
    preserve(s);
    social.record(s);
    sessions.save(r, s);
    if (trip)
      for (const client of r.clients.keys())
        if (client.readyState === 1)
          client.send(
            encode({ type: "transit", sessionId: s.campaignId, ...trip }),
          );
    for (const [client, id] of r.clients)
      if (client.readyState === 1)
        client.send(
          encode(
            view(
              s,
              s.team.players.find((p) => p.id === id),
            ),
          ),
        );
  }
  function join(s, b) {
    check(active(s).length < 8, "Pełny skład");
    const p = {
      id: uuid(),
      token: uuid(),
      name: line(b.name || "Dyżurny", 42),
      online: true,
      ready: false,
      afk: false,
      location: "ANC_GDA_WRZ_HQ",
    };
    assignProfile(s, p, b.profileId);
    s.team.players.push(p);
    scale(s);
    refill(s);
    return p;
  }
  function auth(s, token) {
    check(typeof token === "string" && token.length === 36, "Brak dostępu");
    return check(
      s.team.players.find((x) => x.token === token),
      "Brak dostępu",
    );
  }
  let closing = false;
  const streams = new Set();
  function attach(r, token, client, modern = false) {
    const s = structuredClone(r.s),
      p = auth(s, token);
    if (modern) initialize(s);
    check(p.online || active(s).length < 8);
    p.online = true;
    scale(s);
    refill(s);
    r.clients.set(client, p.id);
    if (s.duty && !live.has(r)) live.set(r, Date.now());
    try {
      commit(r, s);
    } catch (e) {
      r.clients.delete(client);
      if (!r.clients.size) live.delete(r);
      throw e;
    }
    return () => {
      if (
        !r.clients.delete(client) ||
        closing ||
        [...r.clients.values()].includes(p.id)
      )
        return;
      if (!r.clients.size) live.delete(r);
      const state = structuredClone(r.s),
        who = auth(state, token);
      who.online = who.ready = false;
      for (const i of state.interviews)
        if (
          !state.duty &&
          i.participants.includes(who.id) &&
          i.participants.length > 1
        )
          i.participants = i.participants.filter((x) => x !== who.id);
      scale(state);
      if (!s.duty) reconsider(state);
      try {
        commit(r, state);
      } catch {
        console.error("M04 • Nie udało się zapisać rozłączenia.");
      }
    };
  }
  function events(req, res, r, token) {
    const client = {
      readyState: 1,
      send: (json) => res.write("data: " + json + "\n\n"),
    };
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    const leave = attach(r, token, client);
    streams.add(res);
    const pulse = setInterval(() => res.write(": keep-alive\n\n"), 15000);
    pulse.unref();
    res.once("close", () => {
      streams.delete(res);
      clearInterval(pulse);
      client.readyState = 3;
      leave();
    });
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; frame-src 'self' https://www.gdansk.pl https://webcams.windy.com",
    );
    function send(data, status = 200) {
      const json = encode(data);
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(json);
    }
    try {
      const base = origin(req),
        u = new URL(req.url, base),
        route = u.pathname,
        q = u.searchParams;
      if (!access.allowed(req))
        return await access.gate(req, res, u, base, send);
      if (route === "/scenes.json") return send(scenes);
      if (req.method === "GET" && social.serve(route, res)) return;
      if (media.has(route)) {
        const [file, type] = media.get(route);
        res.writeHead(200, {
          "Content-Type": type,
          "Cache-Control": "private, max-age=3600",
        });
        return res.end(fs.readFileSync(file));
      }
      if (
        [
          "/",
          "/app.js",
          "/duty.js",
          "/duty.css",
          "/lobby.js",
          "/lobby.css",
          "/social.js",
          "/dvr.js",
          "/monitoring.css",
          "/atlas.js",
          "/desk.js",
          "/paper.css",
          "/style.css",
        ].includes(route)
      ) {
        res.setHeader(
          "Content-Type",
          (route === "/"
            ? "text/html"
            : route.endsWith(".js")
              ? "text/javascript"
              : "text/css") + ";charset=utf-8",
        );
        return res.end(
          fs.readFileSync(ui + (route === "/" ? "index.html" : route.slice(1))),
        );
      }
      if (!route.startsWith("/api/"))
        return send({ error: "Brak zasobu" }, 404);
      let raw = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        raw += part;
        check(raw.length <= 32000);
      }
      const b = JSON.parse(raw || "{}"),
        post = req.method === "POST";
      if (post)
        check(req.headers["content-type"]?.startsWith("application/json"));
      const campaign = route.match(
        /^\/api\/(?:campaigns|sessions)\/([\w-]+)\/(join|state|ready|events)$/,
      );
      const get = req.method === "GET";
      const token = req.headers.authorization?.replace(/^Bearer /, "");
      const selectors = [
        req.headers["x-session-id"],
        ...q.getAll("sessionId"),
        req.headers["x-campaign-id"],
      ];
      const reply = (s, p) =>
        send({
          sessionId: s.campaignId,
          inviteUrl: base + "/?session=" + s.campaignId,
          token: p.token,
          state: view(s, p),
        });
      if (get && route === "/api/profiles")
        return send({ profiles: publicProfiles });
      if (get && route === "/api/sessions")
        return send({ sessions: sessions.list() });
      if (post && (route === "/api/campaigns" || route === "/api/sessions")) {
        check(
          b.playerCount == null ||
            (Number.isInteger(b.playerCount) &&
              b.playerCount >= 1 &&
              b.playerCount <= 8),
        );
        // Only exclusions derived from an authenticated save may constrain the draw.
        delete b.disabledCaseIds;
        delete b.disabledSeedIds;
        delete b.rngSeed;
        if (b.previous) {
          const old = load(b.previous.campaignId).s;
          auth(old, b.previous.token);
          const modes = b.exclusions || {};
          b.disabledCaseIds = [
            ...old.config.disabledCaseIds.filter(
              (id) => !old.cases.some((x) => x.id === id),
            ),
            ...old.cases
              .filter((x) => x.closed && modes[x.id] === "case")
              .map((x) => x.id),
          ];
          b.disabledSeedIds = [
            ...old.config.disabledSeedIds.filter(
              (id) => !old.cases.some((x) => x.selectedSeedId === id),
            ),
            ...old.cases
              .filter(
                (x) =>
                  x.closed && modes[x.id] === "variant" && x.selectedSeedId,
              )
              .map((x) => x.selectedSeedId),
          ];
        }
        const modern = route === "/api/sessions";
        const mode = b.mode ?? (modern ? "solo" : "coop");
        const label = b.label ?? (modern ? b.name : null);
        const pin = await makePIN(b.pin);
        const s = fresh({
          ...b,
          ...(modern || b.mode ? { weather: undefined, events: [] } : {}),
          sandbox: b.sandbox ?? (modern && b.tutorialEnabled == null),
        });
        if (modern || b.mode) initialize(s);
        const r = sessions.create(s, { mode, label }, pin);
        const p = join(s, {
          ...b,
          name: b.playerName ?? (modern ? undefined : b.name),
        });
        commit(r, s);
        return reply(s, p);
      }
      // Native video range requests cannot set Authorization. Only this
      // recording accepts its path-scoped proof, never the campaign token.
      const mediaRoute = route.match(
        /^\/api\/dvr\/media\/([\w-]+)\/([\w-]+)\/([\w-]+)$/,
      );
      if (get && mediaRoute) {
        const [, room, caseId, poiId] = mediaRoute;
        const s = load(room, ...selectors).s;
        const proof = req.headers.cookie?.match(
          /(?:^|;\s*)dvr=([a-f0-9]{64})(?:;|$)/,
        )?.[1];
        check(
          proof && s.team.players.some((p) => mediaProof(p, route) === proof),
        );
        const index = Number(q.get("frame") ?? 0);
        check(Number.isSafeInteger(index) && index >= 0);
        return stream(req, res, recording(s, caseId, poiId), index);
      }
      const r = load(campaign?.[1], ...selectors);
      if (post && campaign?.[2] === "join") {
        const { pin, mode } = r.s.lobby;
        const returning =
          token && r.s.team.players.some((p) => p.token === token);
        if (!returning && pin) {
          const success = access.limiter(req, "pin:" + r.s.campaignId);
          if (!(await verifyPIN(pin, b.pin)))
            return send({ error: "Nieprawidłowy PIN sesji." }, 401);
          success();
        }
        if (!returning && mode === "solo" && !pin)
          return send(
            { error: "Sesja solo jest dostępna na urządzeniu właściciela." },
            403,
          );
        // Re-read after the asynchronous PIN check. Another join may have committed.
        const s = structuredClone(r.s);
        if (route.startsWith("/api/sessions/")) initialize(s);
        const p = returning
          ? auth(s, token)
          : mode === "solo"
            ? s.team.players[0]
            : join(s, { ...b, name: b.playerName ?? b.name });
        check(p.online || active(s).length < 8, "Pełny skład");
        p.online = true;
        scale(s);
        refill(s);
        commit(r, s);
        return reply(s, p);
      }
      // Never await between a mutable snapshot and its commit.
      const s = structuredClone(r.s);
      const p = auth(s, token);
      if (
        get &&
        (campaign?.[2] === "events" ||
          route === "/api/sessions/events" ||
          route === "/api/events")
      )
        return events(req, res, r, token);
      if (get) {
        const loc = route.match(/^\/api\/places\/([\w-]+)\/photo$/);
        if (loc) {
          const point = [...atlas.places, ...s.extra].find(
            (x) => x.poi_id === loc[1],
          );
          check(point && publicPlace(s, loc[1]), "Nieznane miejsce");
          const pic = await photo(point);
          return sendPicture(
            res,
            pic && s.duty ? { ...pic, credit: credit(pic.credit) } : pic,
          );
        }
        if (route === "/api/cameras/public") {
          const data = await cameras.list(q);
          return send(
            s.duty ? { ...data, cameras: data.cameras.filter(inRegion) } : data,
          );
        }
        const frame = route.match(
          /^\/api\/cameras\/public\/tristar\/(\d+)\/frame$/,
        );
        if (frame) return sendPicture(res, await cameras.frame(frame[1]));
        if (route === "/api/cameras/anpr/hits")
          return send(hits(s, s.duty ? null : q.get("caseId")));
        const gate = route.match(/^\/api\/cameras\/anpr\/([\w-]+)\/image$/);
        if (gate) return sendPicture(res, gatePhoto(s, gate[1]));
        if (route === "/api/dvr/archive")
          return send(archive(s, q.get("caseId")));
        if (route === "/api/dvr/recording") {
          const caseId = q.get("caseId"),
            poiId = q.get("poiId");
          const { info } = recording(s, caseId, poiId);
          if (info.kind !== "photo") {
            info.mediaUrl =
              "/api/dvr/media/" + s.campaignId + "/" + caseId + "/" + poiId;
            res.setHeader(
              "Set-Cookie",
              "dvr=" +
                mediaProof(p, info.mediaUrl) +
                "; HttpOnly; SameSite=Strict; Path=" +
                info.mediaUrl,
            );
          }
          return send(info);
        }
      }
      if (get && (campaign?.[2] === "state" || route === "/api/sessions/state"))
        return send(view(s, p));
      if (req.method === "GET" && route === "/api/social/feed")
        return send(social.read(s, null, q, p));
      const author = /^\/api\/social\/profile\/([\w-]+)$/.exec(route);
      if (req.method === "GET" && author)
        return send(social.read(s, author[1], q, p));
      if (!post && route === "/api/places") {
        const places = [...atlas.places, ...s.extra]
          .filter((x) => publicPlace(s, x.poi_id) && inRegion(x.coords))
          .map((x) =>
            s.duty
              ? cleanPoint(social.decorate(poi(s, x)))
              : social.decorate(poi(s, x)),
          )
          .filter(
            (x) =>
              (!q.get("city") || x.city === q.get("city")) &&
              (!q.get("category") || x.category === q.get("category")) &&
              norm(x.name + x.district + x.city + (x.address || "")).includes(
                norm(q.get("q") || ""),
              ),
          );
        return send({
          places,
          categories: s.duty
            ? [...new Set(atlas.places.map((x) => poi(s, x).category))]
            : Object.keys(atlas.category_counts),
          cities: [...new Set(atlas.places.map((x) => x.city))],
        });
      }
      const remove =
        req.method === "DELETE" &&
        route.match(/^\/api\/cameras\/anpr\/watch\/([^/]+)$/);
      check((post || remove) && p.online, "Połącz się z dyżurką");
      const op =
        campaign?.[2] ||
        (route === "/api/sessions/ready" ? "ready" : route.slice(5));
      let result;
      if (remove) result = watch(s, decodeURIComponent(remove[1]), true);
      else if (op === "cameras/anpr/watch") result = watch(s, b.plate);
      else if (op === "cameras/anpr/save-hit") result = saveHit(s, b);
      else if (op === "dvr/save-frame") result = saveFrame(s, b);
      else if (op === "social/save-evidence") result = social.save(s, b);
      else if (op === "social/mark-read") result = social.markRead(s, p, b);
      else result = command(s, p, op, b);

      commit(r, s);
      send({ state: view(s, p), result });
    } catch (e) {
      if (!e.client) console.error("M04", e.name, e.code || "");
      send(
        { error: e.client ? e.message : "Nie udało się wykonać czynności." },
        e.status || 400,
      );
    }
  });
  const ws = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  ws.on("headers", (headers) =>
    headers.push(
      "Cache-Control: no-cache, no-transform",
      "X-Accel-Buffering: no",
    ),
  );
  const heartbeat = setInterval(() => {
    for (const socket of ws.clients) {
      if (socket.alive === false) {
        socket.terminate();
        continue;
      }
      socket.alive = false;
      socket.ping();
    }
  }, 30000);
  heartbeat.unref();
  server.on("upgrade", (req, socket, head) => {
    let selectors;
    try {
      const url = new URL(req.url, origin(req));
      check(url.pathname === "/ws" && access.allowed(req));
      selectors = [
        req.headers["x-session-id"],
        ...url.searchParams.getAll("sessionId"),
        req.headers["x-campaign-id"],
      ];
    } catch {
      return socket.end(
        "HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n",
      );
    }
    ws.handleUpgrade(req, socket, head, (client) => {
      client.on("pong", () => (client.alive = true));
      client.on("error", () => client.terminate());
      const timer = setTimeout(() => client.terminate(), 8000);
      client.once("close", () => clearTimeout(timer));
      client.once("message", (raw) => {
        try {
          const { campaignId, sessionId, token } = JSON.parse(raw);
          const r = load(campaignId, sessionId, ...selectors);
          clearTimeout(timer);
          client.once("close", attach(r, token, client, !!sessionId));
        } catch {
          client.close(1008);
        }
      });
    });
  });
  // Upgraded sockets are not drained by http.Server.close().
  const close = server.close.bind(server);
  server.close = (callback) => {
    closing = true;
    for (const res of streams) res.end();
    for (const socket of ws.clients) socket.terminate();
    return close(callback);
  };
  server.on("close", () => {
    clearInterval(ticker);
    social.close();
    clearInterval(heartbeat);
    ws.close();
  });
  return server;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  createServer().listen(Number(process.env.PORT || 18790), "127.0.0.1", () =>
    console.log(
      "PROTOKÓŁ ZERO • http://127.0.0.1:" + (process.env.PORT || 18790),
    ),
  );

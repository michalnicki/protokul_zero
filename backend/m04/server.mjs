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
  unlock,
  templates,
  check,
  scale,
  dir,
  line,
  fresh,
  uuid,
  atlas,
  norm,
  poi,
  config,
} from "./world.mjs";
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
export function migrate(s) {
  check(
    ["4.0", "4.1", "4.2"].includes(s.schemaVersion),
    "Nieobsługiwana wersja zapisu",
  );
  s.board.evidenceBlocks ??= [];
  s.board.pinnedItems ??= [];
  s.board.links ??= [];
  s.world.usedInstitutionWarnings ??= [];
  s.world.newsFeed ??= [];
  s.world.districtTrust ??= {};
  s.team.work ??= {};
  s.revision ??= 0;
  s.auditLog ??= [];
  s.extra ??= [];
  s.interviews ??= [];
  s.reports ??= [];
  s.config.disabledSeedIds ??= [];
  s.config.disabledCaseIds ??= [];
  s.config.useRealPoiNames =
    config.useRealPoiNames === true || config.use_real_poi_names === true;
  for (const p of Object.values(s.team.players)) p.online = p.ready = false;
  if (!Array.isArray(s.cases)) s.cases = Object.values(s.cases);
  if (!Array.isArray(s.team.players))
    s.team.players = Object.values(s.team.players);
  for (const p of s.team.players) if (!p.profileId) assignProfile(s, p);
  for (const c of s.cases) {
    if (s.schemaVersion === "4.2") continue;
    const t = check(
      templates.find((x) => x.case_id === c.id),
      "Nieobsługiwany moduł zapisu",
    );
    if (t.truth_seeds && !c.selectedSeedId)
      c.selectedSeedId = t.truth_seeds[0].seed_id;
    c.excludedDocs ??= c.history
      .filter((h) => c.dirty?.includes(h.index))
      .map((h) => h.doc_id);
    delete c.dirty;
    unlock(c);
    for (const h of c.history)
      if (t.interviews?.[h.index]) {
        const n = t.interviews[h.index];
        unlock(c, "interview_done:" + n.npc_id, [n.npc_id]);
        if (
          n.clean_question &&
          h.mode === "PRZESLUCHANIE_ART_233" &&
          !c.excludedDocs.includes(h.doc_id)
        )
          c.flags.protocolId ??= h.doc_id;
      }
  }
  s.schemaVersion = "4.2";
  scale(s);
  return s;
}
function persist(file, s) {
  const tmp = file + "." + uuid();
  fs.writeFileSync(tmp, JSON.stringify(s), { mode: 0o600, flush: true });
  if (fs.existsSync(file)) {
    fs.copyFileSync(file, tmp + ".bak");
    fs.renameSync(tmp + ".bak", file + ".bak");
  }
  fs.renameSync(tmp, file);
}
export function createServer(folder = dir + "saves", providers = {}) {
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const social = createSocial();
  const cameras = createCameras(providers);
  const photo = createPhotos(providers);
  const mediaProof = (p, url) =>
    createHmac("sha256", p.token).update(url).digest("hex");
  function view(s, p) {
    const state = social.decorateState(s, engineView(s, p));
    for (const c of state.cases) {
      const history = s.cases.find((x) => x.id === c.id).history;
      for (const doc of c.documents)
        if (doc.template === "monitoring")
          doc.capture = history.find((d) => d.doc_id === doc.id)?.capture;
    }
    return state;
  }
  const rooms = new Map();
  function load(id) {
    check(/^[0-9a-f-]{36}$/.test(id));
    if (!rooms.has(id)) {
      const file = path.join(folder, id + ".json");
      check(fs.existsSync(file), "Nie znaleziono kampanii");
      let data;
      try {
        data = JSON.parse(fs.readFileSync(file));
      } catch {
        data = JSON.parse(fs.readFileSync(file + ".bak"));
        fs.renameSync(file, file + ".broken." + uuid());
      }
      rooms.set(id, { s: migrate(data), file, clients: new Map() });
    }
    return rooms.get(id);
  }
  function commit(r, s) {
    preserve(s);
    social.record(s);
    s.revision++;
    persist(r.file, s);
    r.s = s;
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
      const u = new URL(req.url, "http://localhost"),
        route = u.pathname,
        q = u.searchParams;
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
      if (req.headers.origin)
        check(new URL(req.headers.origin).host === req.headers.host);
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
        /^\/api\/campaigns\/([a-f0-9-]+)\/(join|state|ready)$/,
      );
      if (!post && route === "/api/profiles")
        return send({ profiles: publicProfiles });
      if (post && route === "/api/campaigns") {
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
        const s = fresh(b),
          p = join(s, b),
          r = {
            clients: new Map(),
            file: path.join(folder, s.campaignId + ".json"),
          };
        commit(r, s);
        rooms.set(s.campaignId, r);
        return send({ token: p.token, state: view(s, p) });
      }
      const get = req.method === "GET";
      // Native video range requests cannot set Authorization. Only this
      // recording accepts its path-scoped proof, never the campaign token.
      const mediaRoute = route.match(
        /^\/api\/dvr\/media\/([\w-]+)\/([\w-]+)\/([\w-]+)$/,
      );
      if (get && mediaRoute) {
        const [, room, caseId, poiId] = mediaRoute;
        const s = load(room).s;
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
      const r = load(campaign?.[1] || req.headers["x-campaign-id"]);
      // No await between snapshot, validation, durable write and broadcast.
      const s = structuredClone(r.s);
      if (post && campaign?.[2] === "join") {
        const p = join(s, b);
        commit(r, s);
        return send({ token: p.token, state: view(s, p) });
      }
      const p = auth(s, req.headers.authorization?.replace(/^Bearer /, ""));
      if (get) {
        const loc = route.match(/^\/api\/places\/([\w-]+)\/photo$/);
        if (loc) {
          const point = [...atlas.places, ...s.extra].find(
            (x) => x.poi_id === loc[1],
          );
          check(point && publicPlace(s, loc[1]), "Nieznane miejsce");
          return sendPicture(res, await photo(point));
        }
        if (route === "/api/cameras/public") return send(await cameras.list(q));
        const frame = route.match(
          /^\/api\/cameras\/public\/tristar\/(\d+)\/frame$/,
        );
        if (frame) return sendPicture(res, await cameras.frame(frame[1]));
        if (route === "/api/cameras/anpr/hits")
          return send(hits(s, q.get("caseId")));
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
      if (!post && campaign?.[2] === "state") return send(view(s, p));
      if (req.method === "GET" && route === "/api/social/feed")
        return send(social.read(s, null, q, p));
      const author = /^\/api\/social\/profile\/([\w-]+)$/.exec(route);
      if (req.method === "GET" && author)
        return send(social.read(s, author[1], q, p));
      if (!post && route === "/api/places") {
        const places = [...atlas.places, ...s.extra]
          .filter((x) => publicPlace(s, x.poi_id))
          .map((x) => social.decorate(poi(s, x)))
          .filter(
            (x) =>
              (!q.get("city") || x.city === q.get("city")) &&
              (!q.get("category") || x.category === q.get("category")) &&
              norm(x.name + x.district + x.city).includes(
                norm(q.get("q") || ""),
              ),
          );
        return send({
          places,
          categories: Object.keys(atlas.category_counts),
          cities: [...new Set(atlas.places.map((x) => x.city))],
        });
      }
      const remove =
        req.method === "DELETE" &&
        route.match(/^\/api\/cameras\/anpr\/watch\/([^/]+)$/);
      check((post || remove) && p.online, "Połącz się z dyżurką");
      const op = campaign?.[2] || route.slice(5);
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
        400,
      );
    }
  });
  const ws = new WebSocketServer({ noServer: true, maxPayload: 4096 });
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
    if (
      req.url !== "/ws" ||
      (req.headers.origin &&
        (!URL.canParse(req.headers.origin) ||
          new URL(req.headers.origin).host !== req.headers.host))
    )
      return socket.destroy();
    ws.handleUpgrade(req, socket, head, (client) => {
      client.on("pong", () => (client.alive = true));
      client.on("error", () => client.terminate());
      const timer = setTimeout(() => client.terminate(), 8000);
      client.once("message", (raw) => {
        try {
          const { campaignId, token } = JSON.parse(raw),
            r = load(campaignId),
            s = structuredClone(r.s),
            p = auth(s, token);
          check(p.online || active(s).length < 8);
          clearTimeout(timer);
          p.online = true;
          scale(s);
          refill(s);
          r.clients.set(client, p.id);
          client.on("close", () => {
            r.clients.delete(client);
            if ([...r.clients.values()].includes(p.id)) return;
            const state = structuredClone(r.s),
              who = auth(state, token);
            who.online = who.ready = false;
            for (const i of state.interviews)
              if (i.participants.includes(who.id) && i.participants.length > 1)
                i.participants = i.participants.filter((x) => x !== who.id);
            scale(state);
            reconsider(state);
            commit(r, state);
          });
          commit(r, s);
        } catch {
          client.close(1008);
        }
      });
    });
  });
  server.on("close", () => {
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

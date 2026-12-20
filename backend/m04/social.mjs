import fs from "node:fs";
import path from "node:path";
import {
  openSocial,
  queryPosts,
  facets,
  unread,
  fold,
  digest,
} from "./social_db.mjs";
import { emitSocial, actionSocial, outcome } from "./social_events.mjs";
import { fileURLToPath } from "node:url";
import { check, dir, iso, hour, now } from "./world.mjs";

const assets = fileURLToPath(
  new URL("../../frontend/assets/", import.meta.url),
);
const unique = (values) =>
  [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pl"));
function readManifest(file) {
  try {
    const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
    return manifest.photos ?? manifest;
  } catch (error) {
    if (error.code !== "ENOENT")
      console.warn("M04 • Nie udało się odczytać katalogu zdjęć miejsc.");
    return {};
  }
}
function imageType(file) {
  // The importer can store JPEG, PNG or WebP under the same .jpg extension.
  const header = Buffer.alloc(12);
  const fd = fs.openSync(file, "r");
  try {
    if (fs.readSync(fd, header, 0, 12, 0) !== 12) return;
  } finally {
    fs.closeSync(fd);
  }
  if (header.readUInt16BE() === 0xffd8) return "image/jpeg";
  if (header.readUInt32BE() === 0x89504e47) return "image/png";
  if (
    header.toString("ascii", 0, 4) === "RIFF" &&
    header.toString("ascii", 8) === "WEBP"
  )
    return "image/webp";
}
export function createSocial(
  root = dir,
  mediaRoot = assets,
  manifest = path.join(root, "places_photos_manifest.json"),
) {
  const db = openSocial(root);
  const photos = readManifest(manifest);
  const images = new Map();
  function register(file) {
    if (
      typeof file !== "string" ||
      !/^assets\/(?:social|places)\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(
        file,
      )
    )
      return;
    if (images.has("/" + file)) return;
    const target = path.resolve(mediaRoot, file.slice(7));
    try {
      if (fs.realpathSync(target) !== target || !fs.statSync(target).isFile())
        return;
      const type = imageType(target);
      if (type) images.set("/" + file, { target, type });
    } catch {
      /* Missing files are optional. */
    }
  }
  let version, authors, groups;
  const dataVersion = db.prepare("PRAGMA data_version");
  function refreshCatalog() {
    const next = dataVersion.get().data_version;
    if (version === next) return;
    images.clear();
    authors = new Map(
      db
        .prepare("SELECT * FROM profiles")
        .all()
        .map((a) => {
          const tags = JSON.parse(a.tags_json);
          return [
            a.id,
            {
              ...a,
              tags,
              search: fold([a.name, a.handle, a.bio, ...tags].join(" ")),
            },
          ];
        }),
    );
    groups = new Map(
      db
        .prepare("SELECT id,name,city FROM groups")
        .all()
        .map((g) => [g.id, g]),
    );
    for (const a of authors.values()) register(a.avatar_photo);
    for (const p of db
      .prepare("SELECT DISTINCT image FROM posts WHERE image IS NOT NULL")
      .all())
      register(p.image);
    for (const meta of Object.values(photos)) register(meta?.file);
    version = next;
  }
  refreshCatalog();
  const local = (file) => {
    const url = "/" + file,
      asset = images.get(url);
    return asset && fs.existsSync(asset.target) ? url : null;
  };
  function serve(route, res) {
    const asset = images.get(route);
    if (!asset) return false;
    let bytes;
    try {
      bytes = fs.readFileSync(asset.target);
    } catch {
      return false;
    }
    res.writeHead(200, {
      "Content-Type": asset.type,
      "Cache-Control": "private, max-age=3600",
    });
    res.end(bytes);
    return true;
  }
  function placePhoto(id) {
    if (!Object.hasOwn(photos, id)) return null;
    const m = photos[id],
      url = local(m?.file);
    if (!url) return null;
    return {
      url,
      author: m.author || "",
      license: m.license || "",
      source_url:
        /^https:\/\/(?:commons\.wikimedia\.org|[a-z]+\.wikipedia\.org)\//i.test(
          m.source_url,
        )
          ? m.source_url
          : null,
      area: /geo_|district/.test(m.strategy || ""),
    };
  }
  const decorate = (place) => ({ ...place, photo: placePhoto(place.poi_id) });
  function decorateState(s, state) {
    const ctx = context(s);
    state.portalRevision = ctx.revision;
    state.unread_social_count = unread(
      db,
      ctx,
      s.team.players.find((p) => p.id === state.playerId),
    );
    for (const c of state.cases) {
      const source = s.cases.find((x) => x.id === c.id);
      c.locations = c.locations.map(decorate);
      const attachments = new Map(
        source.history
          .filter((d) => d.portalPhoto)
          .map((d) => [d.doc_id, d.portalPhoto]),
      );
      for (const d of c.documents) {
        const photo = attachments.get(d.id);
        if (photo && local(photo.url.slice(1))) d.photo = photo;
      }
    }
    return state;
  }
  function identity(id) {
    const a = authors.get(id);
    return {
      id: a.id,
      name: a.name,
      handle: a.handle,
      verified: !!a.verified,
      avatar_url: local(a.avatar_photo),
      initials: a.avatar_initials,
      color: /^#[a-f0-9]{6}$/i.test(a.avatar_color)
        ? a.avatar_color
        : "#256b73",
    };
  }
  function profile(id) {
    const a = authors.get(id);
    return {
      ...identity(id),
      city: a.city,
      district: a.district,
      bio: a.bio,
      tags: a.tags,
    };
  }
  // Backfill older M04 saves from known facts only. Never infer escalation from
  // c.events: that list includes checks skipped by unmet conditions.
  function record(s) {
    for (const c of s.cases) {
      const legacy = !c.socialEvents;
      emitSocial(s, c, "on_open", c.start);
      if (legacy) {
        for (const trigger of c.triggers || []) {
          const [kind, slot, code] = trigger.split(":");
          if (kind === "field_action" && code) actionSocial(s, c, code, slot);
          if (kind === "institution_action_completed") actionSocial(s, c, slot);
        }
      }
      const past = Object.values(c.portalTimes || {})
        .filter((x) => x !== c.start)
        .sort();
      if (c.flags?.leaked_to_press_before_seizure)
        emitSocial(s, c, "on_leak", past[0]);
      if (c.closed) emitSocial(s, c, "on_close:" + outcome(c), past.at(-1));
    }
  }
  function context(s) {
    refreshCatalog();
    record(s);
    const start = Date.parse(s.cases[0].start);
    const current = (now(s) - start) / hour;
    const cases = [],
      events = [];
    for (const c of s.cases) {
      const seed = c.selectedSeedId ?? null;
      const code = /^SIDE_S(\d{2})_/.exec(c.id);
      for (const id of code ? [c.id, "S-" + code[1]] : [c.id]) {
        cases.push({ id, seed });
        for (const [key, event] of Object.entries(c.socialEvents)) {
          if (event.seed !== seed || event.triggered_at_hour > current)
            continue;
          const [kind, ...parts] = key.split(":");
          if (kind === "on_close" && !c.closed) continue;
          const type =
            kind === "on_action" || kind === "on_leak"
              ? "ON_PLAYER_ACTION"
              : kind.toUpperCase();
          const value =
            kind === "on_leak" ? "on_leak" : parts.join(":") || null;
          const row = {
            id,
            seed,
            type,
            value,
            at: event.triggered_at_hour,
            serial: event.serial,
          };
          events.push(row);
          if (kind === "on_close") events.push({ ...row, value: null });
        }
      }
    }
    const conditions = [s.world.weather, ...s.world.activeCityEvents];
    return {
      start,
      hour: current,
      cases,
      events,
      conditions,
      serial: s.socialSerial ?? 0,
      revision: digest(
        JSON.stringify([current, conditions, s.socialSerial, version]),
      ),
    };
  }
  function markRead(s, p, body = {}) {
    const ctx = context(s);
    if (body.portalRevision && ctx.revision !== body.portalRevision)
      return { marked: false };
    p.socialRead = {
      hour: ctx.hour,
      serial: ctx.serial,
      conditions: ctx.conditions,
    };
    return { marked: true };
  }
  function project(p, ctx) {
    const at = ctx.start + Math.round(p.at * hour);
    const { city, district, tags } = p;
    const img = local(p.image),
      credit = img ? null : placePhoto(p.poi_id);
    return {
      id: p.id,
      author: identity(p.author_id),
      group: groups.get(p.group_id),
      city,
      district,
      tags,
      content: p.content,
      photo_url: img || credit?.url || null,
      credit,
      at: iso(at),
      likes: p.likes ?? 0,
      shares: p.shares ?? 0,
      comments: p.comments.map((x) => ({
        author: x.author_id
          ? identity(x.author_id)
          : {
              name: x.author_name,
              handle: "",
              id: "",
              initials: x.author_name.slice(0, 2),
              color: "#256b73",
            },
        text: x.text,
        at: iso(at + (x.offset_min ?? 0) * 60000),
      })),
    };
  }
  function read(s, id, q, player) {
    const ctx = context(s);
    if (id !== null) check(authors.has(id), "Nie znaleziono profilu");
    const page = Number(q.get("page") ?? 1),
      limit = Number(q.get("limit") ?? 25);
    check(
      Number.isSafeInteger(page) &&
        page >= 1 &&
        Number.isInteger(limit) &&
        limit >= 1 &&
        limit <= 100 &&
        Number.isSafeInteger(page * limit),
    );
    const query = (q.get("q") || "").trim();
    check(query.length <= 160);
    const words = [...new Set(fold(query).split(" ").filter(Boolean))];
    const city = q.get("city"),
      district = q.get("district"),
      group = q.get("group"),
      tag = q.get("tag");
    const scope = q.get("scope") || "all";
    check(["all", "shift", "archive"].includes(scope));
    let cursor;
    if (q.has("cursor")) {
      const token = q.get("cursor");
      check(token.length <= 1024);
      try {
        cursor = JSON.parse(Buffer.from(token, "base64url").toString());
      } catch {
        check(false);
      }
      check(
        Array.isArray(cursor) &&
          Number.isFinite(cursor[0]) &&
          typeof cursor[1] === "string",
      );
    }
    const { rows, ...meta } = queryPosts(db, ctx, {
      words,
      scope,
      author: id,
      city,
      district,
      group,
      tag,
      limit,
      page,
      cursor,
    });
    const data = {
      ...meta,
      posts: rows.map((p) => project(p, ctx)),
      page,
      limit,
      now: s.clock.isoNow,
      currentHour: ctx.hour,
      portalRevision: ctx.revision,
      unread_social_count: unread(db, ctx, player),
    };
    if (id) return { ...data, profile: profile(id) };
    if (page === 1) {
      const options = facets(db, ctx, city);
      data.filters = {
        cities: unique(options.cities),
        districts: unique(options.districts),
        groups: [...groups.values()],
        tags: unique(options.tags),
      };
      data.profileCount = authors.size;
      if (words.length && !group && !tag)
        data.people = [...authors.values()]
          .filter((a) => {
            if (
              (city && city !== a.city) ||
              (district && district !== a.district)
            )
              return false;
            return words.every((w) => a.search.includes(w));
          })
          .slice(0, 8)
          .map((a) => identity(a.id));
    }
    return data;
  }
  function save(s, { caseId, postId }) {
    const active = s.cases.filter((x) => !x.closed);
    const c = check(
      caseId === undefined && active.length === 1
        ? active[0]
        : active.find((x) => x.id === caseId),
      "Sprawa niedostępna",
    );
    check(typeof postId === "string" && postId);
    const ctx = context(s);
    const row = check(
      queryPosts(db, ctx, { postId }).rows[0],
      "Wpis niedostępny",
    );
    const docId = "PORTAL_" + postId;
    if (c.history.some((d) => d.doc_id === docId))
      return { docId, created: false };
    const post = project(row, ctx);
    const stamp = (at) =>
      new Date(at).toLocaleString("pl-PL", {
        timeZone: "Europe/Warsaw",
        dateStyle: "medium",
        timeStyle: "short",
      });
    const lines = [
      "PO DRODZE • " + post.group.name,
      post.author.name + " " + post.author.handle,
      [stamp(post.at), post.city, post.district].filter(Boolean).join(" · "),
      "",
      post.content,
      post.tags.map((x) => "#" + x).join(" "),
      ...post.comments.map(
        (x) =>
          "\n" +
          x.author.name +
          " " +
          x.author.handle +
          " · " +
          stamp(x.at) +
          "\n" +
          x.text,
      ),
      "",
      "Zabezpieczono " + stamp(now(s)) + " · " + docId,
    ];
    c.history.push({
      doc_id: docId,
      title: "Po Drodze · " + post.author.name + " · " + stamp(post.at),
      template: "portal",
      portalPhoto:
        post.credit || (post.photo_url ? { url: post.photo_url } : null),
      raw_text: lines.join("\n"),
    });
    return { docId, created: true };
  }
  return {
    serve,
    decorate,
    decorateState,
    read,
    save,
    record,
    markRead,
    close: () => db.close(),
  };
}

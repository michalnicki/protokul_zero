import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { check, dir, iso, norm, now } from "./world.mjs";

const source = "15_portal_spolecznosciowy_trojmiasto.json";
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
const visibleTrigger = (c, trigger) => {
  switch (trigger) {
    case "on_start":
    case "on_open":
      return true;
    case "on_strong":
      return c.closed && c.result?.grade === "STRONG_INDICTMENT";
    case "on_leak":
      return c.flags.leaked_to_press_before_seizure === true;
    default:
      return false;
  }
};
const publicId = (key, i) =>
  "R_" +
  createHash("sha256")
    .update(key + "|" + i)
    .digest("hex")
    .slice(0, 20);
function pageOf(rows, q) {
  const page = Number(q.get("page") ?? 1),
    limit = Number(q.get("limit") ?? 25);
  check(
    Number.isSafeInteger(page) &&
      page >= 1 &&
      Number.isInteger(limit) &&
      limit >= 1 &&
      limit <= 100,
  );
  const start = (page - 1) * limit;
  return {
    page,
    limit,
    total: rows.length,
    hasMore: start + limit < rows.length,
    posts: rows.slice(start, start + limit),
  };
}

export function createSocial(
  root = dir,
  mediaRoot = assets,
  manifest = path.join(root, "places_photos_manifest.json"),
) {
  const db = JSON.parse(fs.readFileSync(path.join(root, source), "utf8"));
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
  for (const a of db.profiles) register(a.avatar_photo);
  for (const p of [
    ...db.posts,
    ...Object.values(db.case_reactive_posts).flat(),
  ])
    register(p.image);
  for (const meta of Object.values(photos)) register(meta?.file);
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
    state.portalRevision = 0;
    for (const c of state.cases) {
      const source = s.cases.find((x) => x.id === c.id);
      state.portalRevision += Object.keys(source.portalTimes ?? {}).length;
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
  const authors = new Map(db.profiles.map((x) => [x.id, x]));
  const groups = new Map(
    db.groups.map(({ id, name, city }) => [id, { id, name, city }]),
  );
  if (
    authors.size !== db.profiles.length ||
    new Set(db.posts.map((x) => x.id)).size !== db.posts.length
  )
    throw Error("M04 • Powtórzone identyfikatory portalu");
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
  // The short codes in the social pack are exact aliases, never prefix matches.
  function events(c) {
    const code = /^SIDE_S(\d{2})_/.exec(c.id);
    const key = Object.hasOwn(db.case_reactive_posts, c.id)
      ? c.id
      : code
        ? "S-" + code[1]
        : null;
    if (!key) return [];
    return (db.case_reactive_posts[key] || []).flatMap((p, i) =>
      visibleTrigger(c, p.trigger) ? [{ ...p, id: publicId(key, i) }] : [],
    );
  }
  function record(s) {
    for (const c of s.cases)
      for (const post of events(c)) {
        c.portalTimes ??= {};
        c.portalTimes[post.id] ??= ["on_start", "on_open"].includes(
          post.trigger,
        )
          ? c.start
          : s.clock.isoNow;
      }
  }
  function rows(s) {
    const start = Date.parse(s.cases[0].start);
    const background = db.posts.map((p) => ({
      p,
      at: start + p.relative_hours * 3600000,
    }));
    const reactive = s.cases.flatMap((c) =>
      events(c).map((p) => ({
        p,
        at: Date.parse(c.portalTimes?.[p.id] || c.start),
      })),
    );
    return [...reactive, ...background]
      .map(({ p, at }) => {
        const a = authors.get(p.author_id);
        return {
          p,
          at,
          city: p.city || a.city,
          district: p.district || a.district,
          tags: p.tags || [],
        };
      })
      .sort((a, b) => b.at - a.at || a.p.id.localeCompare(b.p.id));
  }
  function project({ p, at, city, district, tags }) {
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
        author: identity(x.author_id),
        text: x.text,
        at: iso(at + (x.offset_min ?? 0) * 60000),
      })),
    };
  }
  function read(s, id, q) {
    const visible = rows(s);
    if (id !== null) check(authors.has(id), "Nie znaleziono profilu");
    const query = (q.get("q") || "").trim();
    check(query.length <= 160);
    const words = query.split(/\s+/).map(norm).filter(Boolean);
    const has = (...parts) => {
      const text = norm(parts.join(" "));
      return words.every((w) => text.includes(w));
    };
    const city = q.get("city"),
      district = q.get("district"),
      group = q.get("group"),
      tag = q.get("tag");
    const filtered = visible.filter((x) => {
      const p = x.p,
        a = authors.get(p.author_id);
      if (
        (id && a.id !== id) ||
        (city && city !== x.city) ||
        (district && district !== x.district) ||
        (group && group !== p.group_id) ||
        (tag && !x.tags.some((t) => norm(t) === norm(tag)))
      )
        return false;
      return (
        !words.length ||
        has(
          a.name,
          a.handle,
          a.bio,
          ...a.tags,
          p.content,
          x.city,
          x.district,
          groups.get(p.group_id)?.name,
          ...x.tags,
          ...p.comments.flatMap((y) => [
            y.text,
            authors.get(y.author_id)?.name,
          ]),
        )
      );
    });
    const data = pageOf(filtered, q);
    data.posts = data.posts.map(project);
    data.now = s.clock.isoNow;
    if (id) return { ...data, profile: profile(id) };
    if (data.page === 1) {
      data.filters = {
        cities: unique(visible.map((x) => x.city)),
        districts: unique(
          visible
            .filter((x) => !city || x.city === city)
            .map((x) => x.district),
        ),
        groups: [...groups.values()],
        tags: unique(visible.flatMap((x) => x.tags)),
      };
      data.profileCount = authors.size;
      if (words.length && !group && !tag)
        data.people = db.profiles
          .filter(
            (a) =>
              (!city || city === a.city) &&
              (!district || district === a.district) &&
              has(a.name, a.handle, a.bio, ...a.tags),
          )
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
    const row = check(
      rows(s).find((x) => x.p.id === postId),
      "Wpis niedostępny",
    );
    const docId = "PORTAL_" + postId;
    if (c.history.some((d) => d.doc_id === docId))
      return { docId, created: false };
    const post = project(row);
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
  return { serve, decorate, decorateState, read, save, record };
}

import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { config, dir, distance } from "./world.mjs";
const base = fileURLToPath(new URL("../../", import.meta.url));
export const assets = path.join(base, "frontend/assets");
export function keys() {
  const file = path.join(base, ".env");
  const env = fs.existsSync(file)
    ? parseEnv(fs.readFileSync(file, "utf8"))
    : {};
  const key = (name) => String(env[name] || config[name] || "").trim();
  return {
    google: key("GOOGLE_MAPS_API_KEY"),
    mapillary: key("MAPILLARY_ACCESS_TOKEN"),
    windy: key("WINDY_WEBCAMS_API_KEY"),
  };
}
export function regular(root, file) {
  try {
    const target = path.resolve(root, file);
    return target.startsWith(path.resolve(root) + path.sep) &&
      fs.realpathSync(target) === target &&
      fs.statSync(target).isFile()
      ? target
      : null;
  } catch {
    return null;
  }
}
export function image(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (bytes.readUInt16BE() === 0xffd8) return "image/jpeg";
  if (bytes.readUInt32BE() === 0x89504e47) return "image/png";
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  )
    return "image/webp";
  return null;
}
export async function picture(response) {
  if (
    !response.ok ||
    Number(response.headers.get("content-length")) > 12_000_000
  )
    return null;
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body || []) {
    size += chunk.length;
    if (size > 12_000_000) return null;
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks),
    type = image(bytes);
  return type ? { bytes, type } : null;
}
export function sendPicture(res, pic) {
  if (!pic) {
    res.writeHead(204);
    res.end();
    return;
  }
  if (pic.credit)
    res.setHeader(
      "X-Photo-Credit",
      encodeURIComponent(JSON.stringify(pic.credit)),
    );
  res.writeHead(200, {
    "Content-Type": pic.type,
    "Content-Length": pic.bytes.length,
  });
  res.end(pic.bytes);
}
function getJSON(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}
export function createPhotos({
  root = assets,
  manifest = getJSON(path.join(dir, "places_photos_manifest.json")),
  auth = keys(),
  request = fetch,
} = {}) {
  const catalog = manifest.photos ?? manifest;
  const inflight = new Map();
  const get = (url, headers) =>
    request(url, {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(8500),
    });
  function local(id) {
    const meta = catalog[id],
      file = "places/" + id + ".jpg";
    const override = meta?.file?.match(
      /^assets\/((?:places|social)\/[\w-]+\.(?:jpe?g|png|webp))$/i,
    )?.[1];
    for (const name of new Set([
      override?.startsWith("social/") ? override : null,
      file,
      override,
    ])) {
      if (!name) continue;
      const target = regular(root, name);
      if (!target) continue;
      const bytes = fs.readFileSync(target),
        type = image(bytes);
      if (!type) continue;
      const credit =
        override === name
          ? {
              author: meta.author,
              license: meta.license,
              source_url: meta.source_url,
              area: /geo_|district/.test(meta.strategy || ""),
            }
          : getJSON(target + ".json");
      return { bytes, type, credit };
    }
  }
  async function mapillary(id, coords) {
    const { lat, lng } = coords,
      dy = 80 / 111000,
      dx = dy / Math.cos((lat * Math.PI) / 180);
    const q = new URLSearchParams({
      fields: "id,geometry,thumb_1024_url,creator",
      bbox: [lng - dx, lat - dy, lng + dx, lat + dy].join(","),
      limit: 100,
    });
    const r = await get("https://graph.mapillary.com/images?" + q, {
      Authorization: "OAuth " + auth.mapillary,
    });
    if (!r.ok) return null;
    const rows = (await r.json()).data
      .map((x) => {
        const [lng, lat] = x.geometry?.coordinates || [];
        return { ...x, meters: distance(coords, { lat, lng }) };
      })
      .filter((x) => x.meters <= 80 && x.thumb_1024_url && /^\d+$/.test(x.id))
      .sort((a, b) => a.meters - b.meters);
    for (const row of rows.slice(0, 3)) {
      const u = new URL(row.thumb_1024_url);
      if (
        u.protocol !== "https:" ||
        !/(^|\.)(fbcdn\.net|mapillary\.com|fbsbx\.com)$/i.test(u.hostname)
      )
        continue;
      const pic = await picture(await get(u.href));
      if (!pic) continue;
      const credit = {
        author: (row.creator?.username || "Autor zdjęcia") + " / Mapillary",
        license: "CC BY-SA 4.0",
        source_url: "https://www.mapillary.com/app/?pKey=" + row.id,
        area: true,
      };
      const target = path.join(root, "places", id + ".jpg");
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const tmp = target + "." + randomUUID();
      fs.writeFileSync(tmp, pic.bytes, { flag: "wx" });
      fs.writeFileSync(target + ".json", JSON.stringify(credit));
      fs.renameSync(tmp, target);
      return { ...pic, credit };
    }
    return null;
  }
  async function fetchPhoto(p, bulk) {
    const { poi_id: id, coords } = p;
    if (!/^[\w-]+$/.test(id)) return null;
    const saved = local(id);
    if (saved) return saved;
    if (
      !Number.isFinite(coords?.lat) ||
      !Number.isFinite(coords?.lng) ||
      p.source === "simulation"
    )
      return null;
    // Street View Static is display-only, never prefetch or store panoramas.
    if (!bulk && auth.google) {
      const q = new URLSearchParams({
        size: "640x400",
        source: "outdoor",
        return_error_code: "true",
        location: [coords.lat, coords.lng].join(","),
        key: auth.google,
      });
      try {
        const pic = await picture(
          await get("https://maps.googleapis.com/maps/api/streetview?" + q),
        );
        if (pic)
          return {
            ...pic,
            credit: { author: "Google Street View", area: true },
          };
      } catch {}
    }
    if (auth.mapillary) return mapillary(id, coords);
    return null;
  }
  return function photo(p, bulk = false) {
    const id = p.poi_id;
    if (!inflight.has(id))
      inflight.set(
        id,
        fetchPhoto(p, bulk)
          .catch(() => null)
          .finally(() => inflight.delete(id)),
      );
    return inflight.get(id);
  };
}

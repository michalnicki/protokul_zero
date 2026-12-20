import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import {
  check,
  place,
  knownSlot,
  publicPlace,
  iso,
  now,
  poi,
  hour,
} from "./world.mjs";
import { activeCase, document, track, dvrRoot } from "./anpr.mjs";
import { regular } from "./places_photos.mjs";

export function detectMedia(caseId, poiId, root = dvrRoot) {
  if (![caseId, poiId].every((x) => /^[\w-]+$/.test(x)))
    return { kind: "photo" };
  const base = caseId + "/" + poiId;
  for (const ext of ["mp4", "webm"]) {
    const file = regular(root, base + "." + ext);
    if (file && fs.statSync(file).size)
      return { kind: "video", file, type: "video/" + ext };
  }
  let files = [];
  const folder = path.join(root, caseId);
  if (
    fs.existsSync(folder) &&
    fs.realpathSync(folder) === folder &&
    fs.statSync(folder).isDirectory()
  )
    files = fs
      .readdirSync(folder)
      .filter((n) => n.startsWith(poiId + "_") && /\.jpg$/i.test(n))
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
      .map((n) => regular(root, caseId + "/" + n))
      .filter(Boolean);
  return files.length ? { kind: "frames", files } : { kind: "photo" };
}
function granted(c, slot) {
  return (
    c.flags.PROK_PRZESZUKANIE ||
    c.triggers?.includes("field_action:" + slot.key + ":camera")
  );
}
// Retention is evaluated at acquisition. A preserved recording survives later clock advances.
export function preserve(s) {
  for (const c of s.cases) {
    if (c.closed) continue;
    for (const slot of c.slots) {
      if (!knownSlot(c, slot) || !granted(c, slot)) continue;
      const p = place(s, slot.id);
      if (!p?.cctv?.has_camera) continue;
      c.recordings ??= {};
      c.recordings[slot.id] ??= s.clock.isoNow;
    }
  }
}
function access(s, c, slot) {
  if (!knownSlot(c, slot) || !publicPlace(s, slot.id)) return;
  const p = place(s, slot.id);
  if (!p?.cctv?.has_camera) return;
  const at = Date.parse(c.recordings?.[slot.id] || s.clock.isoNow);
  const expired = at - Date.parse(c.start) > p.cctv.retention_days * 24 * hour;
  const state = !granted(c, slot) ? "locked" : expired ? "expired" : "ready";
  return { poiId: slot.id, name: poi(s, p).name, state };
}
export function archive(s, caseId) {
  const c = activeCase(s, caseId);
  return { cameras: c.slots.map((slot) => access(s, c, slot)).filter(Boolean) };
}
const display = (ms) => iso(ms).slice(0, 19).replace("T", " ");
export function recording(s, caseId, poiId, root = dvrRoot) {
  const c = activeCase(s, caseId);
  const slot = c.slots.find((x) => x.id === poiId);
  check(
    slot && access(s, c, slot)?.state === "ready",
    "Brak dostępu do nagrania",
  );
  const p = place(s, poiId);
  const media = detectMedia(c.id, poiId, root);
  const events = (track(c)?.events || [])
    .filter((x) => x.slot === slot.key)
    .sort((a, b) => a.minutes - b.minutes);
  const origin = Date.parse(c.start);
  const start =
    Math.floor(origin / 60000) * 60000 +
    (media.kind === "photo" ? -150 : (events[0]?.minutes ?? -150)) * 60000;
  const base = start + (p.cctv.clock_drift_sec || 0) * 1000;
  const stop = Math.min(origin, now(s));
  const duration = Math.min(
    Math.floor((stop - start) / 1000),
    media.kind === "frames" ? media.files.length : Infinity,
  );
  const markers = events
    .map((x) => ({
      second: Math.floor((origin + x.minutes * 60000 - start) / 1000),
      detail: x.detail,
    }))
    .filter((x) => x.second >= 0 && x.second < duration);
  const camera =
    "CAM-" +
    createHash("sha256").update(poiId).digest("hex").slice(0, 6).toUpperCase();
  const info = {
    camera,
    name: poi(s, p).name,
    kind: media.kind,
    duration,
    stamp: iso(base),
    markers,
  };
  return { info, media, base };
}
// Only a server-resolved recording may serve media, including byte ranges.
export function stream(req, res, record, index) {
  const { media } = record;
  const file = media.kind === "video" ? media.file : media.files?.[index];
  check(file, "Brak klatki");
  const size = fs.statSync(file).size;
  const headers = {
    "Content-Type": media.type || "image/jpeg",
    "Accept-Ranges": "bytes",
  };
  let start = 0,
    end = size - 1;
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
      if (m[1] && m[2]) end = Math.min(end, Number(m[2]));
    }
    if (!m || start > end || start >= size) {
      res.writeHead(416, { "Content-Range": "bytes */" + size });
      return res.end();
    }
    headers["Content-Range"] = "bytes " + start + "-" + end + "/" + size;
  }
  res.writeHead(range ? 206 : 200, {
    ...headers,
    "Content-Length": end - start + 1,
  });
  const reader = fs.createReadStream(file, { start, end });
  res.on("close", () => reader.destroy());
  reader.on("error", () => res.destroy()).pipe(res);
}
export function saveFrame(s, { caseId, poiId, second }) {
  const { base, info } = recording(s, caseId, poiId);
  check(
    Number.isInteger(second) && second >= 0 && second < info.duration,
    "Nieprawidłowa pozycja nagrania",
  );
  const stamp = display(base + second * 1000),
    hm = stamp.slice(11, 16);
  const id = "DVR_" + caseId + "_" + poiId + "_" + hm.replace(":", "");
  const details = info.markers
    .filter((x) => second >= x.second && second < x.second + 60)
    .map((x) => x.detail);
  return document(
    activeCase(s, caseId),
    id,
    "DVR · " + info.camera + " · " + hm,
    [
      "KOPIA KLATKI   /   " + info.camera,
      info.name,
      stamp,
      "",
      ...(details.length
        ? details
        : ["Brak sygnału z detektora ruchu w tej sekundzie."]),
      "",
      "Pozycja w zapisie   " + second + " s",
      "Źródło   " +
        {
          video: "plik wideo",
          frames: "sekwencja obrazów",
          photo: "rekonstrukcja rejestratora",
        }[info.kind],
    ],
    { kind: info.kind, poiId, second, camera: info.camera, stamp },
  );
}

import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { check, dir, iso, now } from "./world.mjs";
import { assets, regular, image } from "./places_photos.mjs";
const file = path.join(dir, "monitoring.json");
const tracks = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, "utf8"))
  : [];
export const dvrRoot = path.join(assets, "dvr");
export function track(c, pack = tracks) {
  if (c.closed) return;
  return pack.find(
    (x) => x.case_id === c.id && x.seed_id === (c.selectedSeedId ?? null),
  );
}
export function activeCase(s, id) {
  return check(
    s.cases.find((c) => c.id === id && !c.closed),
    "Brak aktywnej sprawy",
  );
}
export function document(c, id, title, lines, capture) {
  const exists = c.history.some((x) => x.doc_id === id);
  if (!exists)
    c.history.push({
      doc_id: id,
      title,
      template: "monitoring",
      capture,
      raw_text: lines.join("\n"),
    });
  return { docId: id, created: !exists };
}
export function watch(s, value, remove = false) {
  check(typeof value === "string" && value.length <= 24);
  const plate = value.toUpperCase().replace(/[\s-]/g, "");
  check(
    /^(?:[A-Z]{2}[A-Z0-9]{3,6}|[A-Z]{2}[A-Z0-9]{0,5}\*)$/.test(plate),
    "Wpisz numer albo prefiks zakończony *",
  );
  s.watchlist ??= [];
  if (remove) s.watchlist = s.watchlist.filter((x) => x !== plate);
  else if (!s.watchlist.includes(plate)) {
    check(s.watchlist.length < 60, "Lista obserwacyjna jest pełna");
    s.watchlist.push(plate);
  }
  return { watchlist: s.watchlist };
}
export function hits(s, caseId, pack = tracks, root = dvrRoot) {
  const watchlist = s.watchlist || [],
    hits = [];
  for (const c of s.cases) {
    if (c.closed || (caseId && c.id !== caseId)) continue;
    const data = track(c, pack);
    if (!data) continue;
    for (const [index, x] of data.gates.entries()) {
      const plate = x.plate;
      if (
        !watchlist.some((w) =>
          w.endsWith("*") ? plate.startsWith(w.slice(0, -1)) : w === plate,
        )
      )
        continue;
      const at = Date.parse(c.start) + x.minutes * 60000;
      if (at > now(s)) continue;
      const id =
        x.hit_id ??
        createHash("sha256")
          .update(JSON.stringify([c.id, data.seed_id, index, x]))
          .digest("hex")
          .slice(0, 20);
      const jpg = regular(root, "anpr/" + id + ".jpg");
      hits.push({
        id,
        caseId: c.id,
        plate,
        at: iso(at),
        camera: x.camera,
        direction: x.direction,
        detail: x.detail,
        hasImage: !!jpg,
      });
    }
  }
  hits.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return { watchlist, hits };
}
export function gatePhoto(s, id) {
  const x =
    hits(s).hits.find((x) => x.id === id) ||
    s.cases
      .flatMap((c) => c.history)
      .find((d) => d.capture?.kind === "gate" && d.capture.id === id)?.capture;
  if (!x?.hasImage) return null;
  const file = regular(dvrRoot, "anpr/" + id + ".jpg");
  if (!file) return null;
  const bytes = fs.readFileSync(file),
    type = image(bytes);
  return type ? { bytes, type } : null;
}
export function saveHit(s, { caseId, hitId }) {
  const c = activeCase(s, caseId);
  const x = check(
    hits(s, caseId).hits.find((x) => x.id === hitId),
    "Odczyt niedostępny",
  );
  const id = "ANPR_" + caseId + "_" + x.id;
  return document(
    c,
    id,
    "ANPR · " + x.plate + " · " + x.at.slice(11, 19),
    [
      "REJESTR PRZEJAZDÓW  /  LPR · IR",
      x.camera,
      x.at.slice(0, 19).replace("T", " ") + "  •  " + x.direction,
      "Odczyt    " + x.plate,
      "",
      x.detail,
      "",
      "Numer odczytu   " + x.id,
      "Zabezpieczono   " + s.clock.isoNow.slice(0, 19).replace("T", " "),
    ],
    { kind: "gate", ...x },
  );
}

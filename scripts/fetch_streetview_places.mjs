import { setTimeout as wait } from "node:timers/promises";
import { parseArgs } from "node:util";
import { atlas } from "../backend/m04/world.mjs";
import { createPhotos, keys } from "../backend/m04/places_photos.mjs";

const { values } = parseArgs({
  options: {
    "anchors-only": { type: "boolean" },
    all: { type: "boolean" },
    delay: { type: "string", default: "1000" },
  },
});
const delay = Number(values.delay);
if (
  (values.all && values["anchors-only"]) ||
  !Number.isFinite(delay) ||
  delay < 0
)
  throw Error("Wybierz --anchors-only lub --all i --delay w ms.");
const auth = keys(),
  photo = createPhotos({ auth });
const targets = atlas.places.filter((p) => values.all || p.tier === 1);
let count = 0;
for (const p of targets) {
  if (await photo(p, true)) count++;
  if (auth.mapillary && delay) await wait(delay);
}
console.log(
  "Zdjęcia lokalne i Mapillary: %d / %d. Google Street View wyłącznie na żądanie.",
  count,
  targets.length,
);

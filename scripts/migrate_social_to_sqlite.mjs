import fs from "node:fs";
import path from "node:path";
import {
  migrate,
  defaultPacks,
  filesIn,
  socialDir,
} from "../backend/m04/social_db.mjs";
try {
  const extras = process.argv
    .slice(2)
    .flatMap((f) => (fs.statSync(f).isDirectory() ? filesIn(f) : [f]));
  const files = new Set(
    [...defaultPacks(socialDir), ...extras].map((f) => path.resolve(f)),
  );
  const counts = migrate(socialDir, files);
  console.log("Po Drodze · SQLite / FTS5", counts);
} catch (error) {
  console.error(
    "Migracja nieudana. Sprawdź format paczek oraz odwołania do autorów i grup.",
    error.code || error.name,
  );
  process.exitCode = 1;
}

import fs from "node:fs";
import path from "node:path";
import { randomInt, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import {
  assignProfile,
  unlock,
  templates,
  check,
  scale,
  uuid,
  config,
  line,
} from "./world.mjs";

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

const derive = promisify(scrypt);
export async function makePIN(pin) {
  if (pin == null || pin === "") return null;
  check(
    typeof pin === "string" && /^\d{4,8}$/.test(pin),
    "PIN musi mieć od 4 do 8 cyfr.",
  );
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: (await derive(pin, salt, 32)).toString("hex") };
}
export async function verifyPIN(protection, pin) {
  if (!protection) return true;
  return (
    typeof pin === "string" &&
    /^\d{4,8}$/.test(pin) &&
    timingSafeEqual(
      Buffer.from(protection.hash, "hex"),
      await derive(pin, protection.salt, 32),
    )
  );
}
const valid =
  /^(?:PZ-[A-Z0-9]{4,12}|LEGACY-MAIN|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function atomic(file, s) {
  const tmp = file + "." + uuid() + ".tmp";
  try {
    fs.writeFileSync(tmp, JSON.stringify(s), {
      flag: "wx",
      mode: 0o600,
      flush: true,
    });
    if (fs.existsSync(file)) {
      fs.copyFileSync(file, tmp + ".bak");
      fs.renameSync(tmp + ".bak", file + ".bak");
    }
    fs.renameSync(tmp, file);
  } finally {
    for (const name of [tmp, tmp + ".bak"])
      if (fs.existsSync(name)) fs.unlinkSync(name);
  }
}
function meta(s) {
  return {
    sessionId: s.campaignId,
    label: s.lobby.label,
    mode: s.lobby.mode,
    currentHour:
      (Date.parse(s.clock.isoNow) - Date.parse(s.cases[0].start)) / 3600000,
    lastActivity: s.lobby.lastActivity,
    hasPin: !!s.lobby.pin,
  };
}
function normalize(s, id) {
  check(valid.test(id));
  if (s.campaignId !== id) {
    if (valid.test(s.campaignId)) s.legacyId = s.campaignId;
    s.campaignId = id;
  }
  s.sessionId = id;
  s.lobby ??= {
    mode: "coop",
    label: id === "LEGACY-MAIN" ? "Poprzednia służba" : "Kampania " + id,
    lastActivity: s.createdAtReal || new Date().toISOString(),
    pin: null,
  };
  return migrate(s);
}
export function createSessions(folder, legacyRoot) {
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const rooms = new Map(),
    aliases = new Map(),
    catalog = new Map();
  const filename = (id) => path.join(folder, id + ".json");
  function register(s) {
    catalog.set(s.campaignId, meta(s));
    if (valid.test(s.legacyId) && s.legacyId !== s.campaignId)
      aliases.set(s.legacyId, s.campaignId);
  }
  function read(id) {
    const file = filename(id);
    const parse = (f) => {
      const s = JSON.parse(fs.readFileSync(f, "utf8"));
      check(s.campaignId === id);
      return normalize(s, id);
    };
    let state;
    try {
      state = parse(file);
    } catch (error) {
      if (!fs.existsSync(file + ".bak")) throw error;
      state = parse(file + ".bak");
      if (fs.existsSync(file)) fs.renameSync(file, file + ".broken." + uuid());
      atomic(file, state);
    }
    return state;
  }
  // Keep only public summaries in memory until a room is opened.
  const ids = new Set(
    fs
      .readdirSync(folder)
      .filter((n) => /\.json(?:\.bak)?$/.test(n))
      .map((n) => n.split(".")[0])
      .filter((id) => valid.test(id)),
  );
  for (const id of ids) {
    try {
      register(read(id));
    } catch {
      console.warn(
        "M04 • Nie udało się odczytać zapisu sesji. Zachowano oryginał.",
      );
    }
  }
  function resolve(...values) {
    const supplied = values.filter((x) => x != null && x !== "");
    const normalized = supplied.map((x) => {
      check(typeof x === "string" && valid.test(x), "Nieprawidłowy kod sesji");
      return aliases.get(x) || x;
    });
    check(
      normalized.length && normalized.every((x) => x === normalized[0]),
      "Niezgodny identyfikator sesji",
    );
    return normalized[0];
  }
  function allocate() {
    let id;
    do {
      id =
        "PZ-" +
        Array.from(
          { length: 6 },
          () => alphabet[randomInt(alphabet.length)],
        ).join("");
    } while (catalog.has(id) || fs.existsSync(filename(id)));
    return id;
  }
  if (legacyRoot) {
    const saves = path.join(legacyRoot, "saves");
    const sources = [
      "save.json",
      "campaign.json",
      "state.json",
      "m04_save.json",
      "session.json",
    ].map((f) => path.join(legacyRoot, f));
    if (fs.existsSync(saves))
      for (const f of fs.readdirSync(saves).sort())
        if (f.endsWith(".json")) sources.push(path.join(saves, f));
    for (const file of sources) {
      if (!fs.existsSync(file) && !fs.existsSync(file + ".bak")) continue;
      try {
        let s;
        try {
          s = JSON.parse(fs.readFileSync(file, "utf8"));
        } catch {
          s = JSON.parse(fs.readFileSync(file + ".bak", "utf8"));
        }
        if (!s?.team?.players || !s.cases || !s.clock) continue;
        if (catalog.has(s.campaignId) || aliases.has(s.campaignId)) continue;
        const id = !ids.has("LEGACY-MAIN") ? "LEGACY-MAIN" : s.campaignId;
        if (!valid.test(id) || fs.existsSync(filename(id))) continue;
        normalize(s, id);
        atomic(filename(id), s);
        ids.add(id);
        register(s);
      } catch {
        console.warn(
          "M04 • Nie udało się przenieść starszego zapisu. Zachowano oryginał.",
        );
      }
    }
  }
  function load(...values) {
    const id = resolve(...values);
    check(catalog.has(id), "Nie znaleziono sesji");
    if (!rooms.has(id)) rooms.set(id, { s: read(id), clients: new Map() });
    return rooms.get(id);
  }
  function save(room, s) {
    check(
      valid.test(s.campaignId) &&
        (!room.s || room.s.campaignId === s.campaignId),
    );
    s.sessionId = s.campaignId;
    s.lobby.lastActivity = new Date().toISOString();
    s.revision++;
    atomic(filename(s.campaignId), s);
    room.s = s;
    rooms.set(s.campaignId, room);
    register(s);
  }
  function create(s, { mode, label }, pin) {
    check(mode === "solo" || mode === "coop", "Wybierz tryb sesji.");
    s.campaignId = allocate();
    s.lobby = {
      mode,
      label: label
        ? line(label, 60)
        : mode === "solo"
          ? "Służba indywidualna"
          : "Służba zespołowa",
      pin,
    };
    return { clients: new Map() };
  }
  return {
    load,
    create,
    save,
    resolve,
    meta,
    list: () =>
      [...catalog.values()].sort((a, b) =>
        b.lastActivity.localeCompare(a.lastActivity),
      ),
  };
}

import { calendar } from "./records.mjs";
const categories = {
  urzedy_prawo_edukacja: "Urzędy i uczelnie",
  zdrowie_i_pomoc: "Zdrowie i pomoc",
  przemysl_port_moto: "Przemysł i port",
  komunikacja_wezly: "Transport",
  kultura_sport_rozrywka: "Kultura i sport",
  zielen_woda_otwarta: "Parki i plaże",
  handel_i_uslugi: "Handel i usługi",
  gastronomia_i_noc: "Gastronomia",
  noclegi_i_turystyka: "Noclegi i turystyka",
  finanse_i_slad_cyfrowy: "Finanse",
};
export const inRegion = ({ lat, lng } = {}) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= 54.15 &&
  lat <= 54.72 &&
  lng >= 18.15 &&
  lng <= 19.08;
const tidy = (t) =>
  String(t || "")
    .replace(
      /\s*\([^()]*lokacja fabularna[^()]*\)|BTS_\w+|Po Drodze · Materiał własny M04/gi,
      "",
    )
    .trim();
import fs from "node:fs";
import { emitSocial, outcome } from "./social_events.mjs";
import { randomUUID, randomInt } from "node:crypto";
import { fileURLToPath } from "node:url";
export const dir = fileURLToPath(
  new URL("../../server-data/", import.meta.url),
);
const read = (name) => JSON.parse(fs.readFileSync(dir + name));
function package42(prefix) {
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.startsWith(prefix) && /\.json$/i.test(name));
  if (files.length !== 1) throw Error("Niejednoznaczny pakiet " + prefix);
  const data = read(files[0]);
  if (data.schema_version !== "4.2")
    throw Error("Nieobsługiwany schemat " + prefix);
  return data;
}
export const [staff, catalog, systems, atlas, context, config] = [
  "01",
  "02",
  "03",
  "places_trojmiasto.json",
  "context.json",
  "config.json",
].map(read);
export const { profiles } = package42("10");
const main = package42("11"),
  side = package42("12");
export const tutorial = main.modules.find((x) => x.tier === "TUTORIAL"),
  road = side.side_cases.find((x) => x.case_id.startsWith("SIDE_S01_")),
  pool = { ...side, main_cases: main.modules.filter((x) => x.tier === "MAIN") },
  templates = [
    ...main.modules,
    ...side.side_cases,
    ...side.micro_interventions,
  ],
  weather = systems.D_presja_pogoda_korki_media.weather_and_city_modifiers;
const matches = (list, ids, key) =>
  list.length === ids.length &&
  ids.every(
    (prefix) => list.filter((x) => x[key]?.startsWith(prefix)).length === 1,
  );
const series = (n) => Array.from({ length: n }, (_, i) => i + 1);
if (
  !tutorial ||
  !road ||
  profiles.length !== 8 ||
  new Set(profiles.map((x) => x.profile_id)).size !== 8 ||
  profiles.some((x) => !x.modifiers || !x.profile_id) ||
  !matches(
    main.modules,
    ["TUT_00_", ...[..."ABCDEF"].map((x) => "MAIN_" + x + "_")],
    "case_id",
  ) ||
  !matches(
    side.side_cases,
    series(9).map((x) => "SIDE_S0" + x + "_"),
    "case_id",
  ) ||
  !matches(
    side.micro_interventions,
    series(6).map((x) => "M0" + x + "_"),
    "case_id",
  )
)
  throw Error("Niespójne pakiety M04.2");
export const modifiers = (p) =>
  profiles.find((x) => x.profile_id === p?.profileId)?.modifiers || {};
export function assignProfile(s, p, id) {
  const free = profiles.filter(
    (x) =>
      !s.pendingActions.some((a) => a.actorId === x.profile_id) &&
      !s.team.players.some((y) => y !== p && y.profileId === x.profile_id),
  );
  const choice = id ? free.find((x) => x.profile_id === id) : free[0];
  check(choice, "Profil niedostępny. Wybierz inny profil.");
  p.profileId = choice.profile_id;
}
export const publicProfiles = profiles.map(
  ({
    profile_id: id,
    title,
    bio,
    advantage_label: advantage,
    drawback_label: drawback,
  }) => ({ id, title, bio, advantage, drawback }),
);
export const uuid = randomUUID,
  now = (s) => Date.parse(s.clock.isoNow),
  iso = (ms) => {
    const offset = new Intl.DateTimeFormat("en", {
      timeZone: "Europe/Warsaw",
      timeZoneName: "longOffset",
    })
      .formatToParts(ms)
      .find((x) => x.type === "timeZoneName")
      .value.slice(3);
    return (
      new Date(ms + Number(offset.slice(0, 3)) * 3600000)
        .toISOString()
        .slice(0, 19) + offset
    );
  },
  hour = 3600000;
export function check(value, msg = "Nieprawidłowe dane") {
  if (!value) throw Object.assign(new Error(msg), { client: true });
  return value;
}
export function line(x, max = 180) {
  check(typeof x === "string" && x.trim() && x.length <= max);
  return x.trim();
}
export function norm(t) {
  return t
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");
}
export function choose(s, list) {
  s.random = (Math.imul(s.random, 1664525) + 1013904223) >>> 0;
  return list[Math.floor((s.random / 4294967296) * list.length)];
}
export function distance(a, b) {
  const r = Math.PI / 180;
  return (
    12742000 *
    Math.asin(
      Math.sqrt(
        Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
          Math.cos(a.lat * r) *
            Math.cos(b.lat * r) *
            Math.sin(((a.lng - b.lng) * r) / 2) ** 2,
      ),
    )
  );
}
// Resolve from the persisted variant only. No campaign mutates the source.
const variants = new Map();
for (const t of templates) {
  const options = new Map();
  variants.set(t.case_id, options);
  for (const seed of t.truth_seeds || []) {
    const overrides = new Map(
      seed.seed_interviews_overrides.map((x) => [x.npc_id, x]),
    );
    if (!seed.seed_id || options.has(seed.seed_id))
      throw Error("Niepoprawny wariant");
    options.set(seed.seed_id, {
      ...t,
      documents: [...t.documents, ...seed.seed_documents],
      interviews: t.interviews.map((n) => ({
        ...n,
        ...overrides.get(n.npc_id),
      })),
      prosecutor_validation: seed.prosecutor_validation,
      server_truth: { culprit: seed.culprit, summary: seed.summary },
    });
  }
}
export function spec(c) {
  const base = templates.find((x) => x.case_id === c.id);
  if (!base?.truth_seeds) return check(base);
  return check(
    variants.get(c.id).get(c.selectedSeedId),
    "Brak wariantu w pakiecie",
  );
}
export function available(c, item) {
  return (
    !!item &&
    (item.unlocked_at_start === true ||
      c.grants?.includes(item.npc_id || item.slot_key || item.doc_id) ||
      !!item.unlock_condition
        ?.split(" OR ")
        .some((k) => c.triggers?.includes(k)))
  );
}
export function unlock(c, key, grants = []) {
  c.triggers ??= [];
  c.grants ??= [];
  for (const grant of grants)
    if (!c.grants.includes(grant)) c.grants.push(grant);
  const add = (k) => {
    if (k && !c.triggers.includes(k)) c.triggers.push(k);
  };
  add(key);
  for (const id of c.docs) add("doc_unlocked:" + id);
  const docs = spec(c).documents || [];
  let count;
  do {
    count = c.docs.length;
    for (const d of docs)
      if (!c.docs.includes(d.doc_id) && available(c, d)) {
        c.docs.push(d.doc_id);
        add("doc_unlocked:" + d.doc_id);
      }
  } while (count !== c.docs.length);
}
export function knownSlot(c, slot) {
  return available(
    c,
    spec(c).slot_requirements?.find((x) => x.slot_key === slot.key),
  );
}
export function publicPlace(s, id) {
  if (s.duty && atlas.places.some((x) => x.poi_id === id)) return true;
  return !s.cases.some(
    (c) => !c.closed && c.slots.some((x) => x.id === id && !knownSlot(c, x)),
  );
}
// Service desks share municipal sites. They do not claim new street addresses.
export const sites = {
  INST_PROKURATURA: "ANC_GDA_PROK_REJ",
  INST_LAB_KWP: "ANC_GDA_KWP",
  INST_MEDYCYNA_SOR: "ANC_GDA_UCK",
  INST_PATROLE: "ANC_GDA_WRZ_HQ",
  INST_CBSP: "ANC_GDA_KWP",
  INST_CBZC: "ANC_GDA_KWP",
  INST_KAS: "ANC_GDA_BALTIC_HUB",
  INST_STRAZ_GRANICZNA: "ANC_GDA_MOSG",
  INST_GIIF_AML: "ANC_GDA_PROK_REJ",
  INST_CBA_UOKIK: "ANC_GDA_PROK_REJ",
  INST_WIOS_PIP_MOPS: "ANC_GDA_WIOS",
  INST_INTERPOL_EUROPOL: "ANC_GDA_KWP",
  INST_PRASA: "ANC_GDA_WRZ_HQ",
};
export const place = (s, id) =>
  s.extra.find((x) => x.poi_id === id) ||
  atlas.places.find((x) => x.poi_id === id);
export function poi(s, p) {
  const {
    poi_id,
    city,
    district,
    coords,
    category,
    subcategory,
    bts_sector,
    cctv,
  } = p;
  if (s.duty) {
    const official =
      Object.values(sites).includes(poi_id) ||
      [
        "komenda_komisariat",
        "sad_prokuratura",
        "szpital_sor",
        "urzad_miasta",
      ].includes(subcategory);
    const actions = official
      ? ["travel"]
      : ["travel", "quiet", "sirens", "inspect", "observe"];
    if (!official && cctv.has_camera) actions.push("camera");
    return {
      poi_id,
      city,
      district: tidy(district),
      coords,
      category: categories[category] || "Pozostałe miejsca",
      name: tidy(s.config.useRealPoiNames ? p.real_name : p.public_alias),
      address: p.source === "simulation" ? "" : tidy(p.address),
      official,
      actions,
      hasCamera: cctv.has_camera,
      retention: cctv.retention_days,
    };
  }
  return {
    poi_id,
    city,
    district,
    coords,
    category,
    subcategory,
    bts_sector,
    name: s.config.useRealPoiNames ? p.real_name : p.public_alias,
    hasCamera: cctv.has_camera,
    retention: cctv.retention_days,
    offline: p.source === "simulation",
  };
}
function resolve(s, t) {
  const slots = [];
  for (const req of t.slot_requirements ?? []) {
    const free = atlas.places.filter(
      (p) =>
        !Object.values(sites).includes(p.poi_id) &&
        !p.locked_by_case &&
        !s.world.lockedPois[p.poi_id],
    );
    const f = req.fallback || req;
    let p = free.find((x) => x.poi_id === req.preferred_anchor);
    const matches = (x) =>
      ["category", "subcategory", "city", "district"].every(
        (k) => !f[k] || [f[k]].flat().includes(x[k]),
      ) &&
      (!f.scenario_slots ||
        f.scenario_slots.some((v) => x.scenario_slots.includes(v)));
    if (!p && (!req.preferred_anchor || req.fallback)) {
      const options = free.filter(matches);
      p =
        choose(
          s,
          options.filter((x) => !f.city || x.city === f.city[0]),
        ) || choose(s, options);
    }
    if (!p) {
      // Missing local OSM coverage. Do not silently use a real, unrelated business.
      const base =
        atlas.places.find((x) => x.poi_id === req.preferred_anchor) ||
        atlas.places.find((x) => x.district === f.district?.[0]) ||
        atlas.places.find((x) => x.city === f.city?.[0]) ||
        atlas.places[0];
      const fallback = {
        LOC_RESTAURACJA: { lat: 54.5183, lng: 18.5422 },
        LOC_LAKIERNIA: { lat: 54.5712, lng: 18.3981 },
      };
      const coords = fallback[req.slot_key] || {
        lat: base.coords.lat + 0.0005,
        lng: base.coords.lng + 0.0002 * s.extra.length,
      };
      const sector = atlas.bts_sectors.toSorted(
        (a, b) => distance(coords, a) - distance(coords, b),
      )[0];
      const label = String(
          [f.subcategory || req.slot_key.slice(4)].flat()[0],
        ).replaceAll("_", " "),
        name =
          label[0].toUpperCase() +
          label.slice(1) +
          " · " +
          (f.district?.[0] || f.city?.[0] || base.city);
      p = {
        ...base,
        poi_id: "SIM-" + uuid(),
        coords,
        source: "simulation",
        real_name: name,
        public_alias: name,
        city: f.city?.[0] || base.city,
        district:
          f.district?.[0] ||
          { LOC_RESTAURACJA: "Śródmieście", LOC_LAKIERNIA: "Rumia" }[
            req.slot_key
          ] ||
          base.district,
        category: f.category || base.category,
        subcategory: f.subcategory || base.subcategory,
        bts_sector: sector.id,
        cctv: {
          has_camera: true,
          clock_drift_sec: choose(s, [-75, 39, 88]),
          retention_days: 7,
        },
      };
      s.extra.push(p);
    }
    s.world.lockedPois[p.poi_id] = t.case_id;
    slots.push({
      key: req.slot_key,
      id: p.poi_id,
      bts: p.bts_sector,
      cameras: [...atlas.places, ...s.extra]
        .filter((x) => x.cctv.has_camera && distance(p.coords, x.coords) <= 150)
        .map((x) => x.poi_id),
    });
  }
  return slots;
}
export function report(s, text) {
  s.reports.unshift({ date: s.clock.isoNow, text });
}
export function mutate(s, impact) {
  for (const [k, v] of Object.entries(impact ?? {}))
    if (Object.hasOwn(s.world.cityNodes, k)) {
      const clamp = (n) => Math.min(3, Math.max(-3, n + v));
      s.world.cityNodes[k] = clamp(s.world.cityNodes[k]);
      if (k === "zaufanie_dzielnic" && s.district)
        s.world.districtTrust[s.district] = clamp(
          s.world.districtTrust[s.district] || 0,
        );
    }
}
export const active = (s) => s.team.players.filter((p) => p.online);
export function scale(s) {
  const n = active(s).length;
  const i = n < 3 ? 0 : n < 6 ? 1 : 2;
  const model = Object.values(
    staff.player_team_model.scaling_for_1_to_8_players,
  )[i];
  s.team.fieldVehiclesTotal = model.field_vehicles;
  s.team.npcSupport =
    now(s) < s.team.suspendedUntil
      ? []
      : model.npc_support_available.map((id) => ({
          id,
          name: staff.department_and_support_npcs.find((x) => x.npc_id === id)
            .name,
          hours: s.team.work[id] || 0,
          fatigue: fatigue(s.team.work[id] || 0),
        }));
  if (s.duty && !(now(s) < s.team.suspendedUntil))
    s.team.npcSupport = publicProfiles
      .filter((x) => !s.team.players.some((y) => y.profileId === x.id))
      .map(({ id, title, advantage }) => ({
        id,
        name: title,
        advantage,
        hours: s.team.work[id] || 0,
        fatigue: fatigue(s.team.work[id] || 0),
      }));
  s.team.limits = [
    [2, 2],
    [2, 3],
    [3, 4],
  ][i];
}
export const fatigue = (h) =>
  h >= 16 ? "EXHAUSTED" : h >= 10 ? "TIRED" : "FRESH";
export function news(s, headline, echo) {
  const local = [
    "Znowu pojedziemy jednym torem. Pasażerowie z Redy chcą późniejszego ostatniego pociągu.",
    "Na Zaspie podzielili podwórko. Jedna ławka dla palaczy, trzy dla sąsiadów.",
    "Orłowo. Po nocnym przypływie z plaży zniknął kawałek schodów.",
    "Stoczniowcy zbierają zdjęcia dawnych szatni. W sobotę spotkanie przy bramie.",
    "Sopot. Spór o dostawy na deptaku przed siódmą wrócił na komisję.",
    "Na Przymorzu wraca kino na ścianie bloku. Głosowanie do piątku.",
    "Kto karmi mewy na peronie? Kolejarze apelują o porządek.",
    "Rumia otwiera bibliotekę w niedzielę. Na próbę do końca miesiąca.",
    "Wrzeszcz. Sprzedawcy z rynku nie chcą wyższych opłat za stoiska.",
  ];
  const i = (s.world.newsFeed.length / 5) * 3;
  s.world.newsFeed.unshift(
    ...[
      headline,
      local[i % 9],
      local[(i + 1) % 9],
      echo,
      local[(i + 2) % 9],
    ].map((text) => ({ text, date: s.clock.isoNow })),
  );
}
export function dispatch(s, tier, optional = false, force = false) {
  const open = s.cases.filter((c) => !c.closed);
  const tags = new Set(open.flatMap((c) => spec(c).collision_tags || []));
  const seeds = (t) =>
    (t.truth_seeds || []).filter(
      (x) => !s.config.disabledSeedIds.includes(x.seed_id),
    );
  const main = tier === "MAIN";
  if (
    !force &&
    tier !== "TUTORIAL" &&
    open.filter((c) => (c.tier === "MAIN") === main).length >=
      s.team.limits[main ? 0 : 1]
  ) {
    if (optional) return;
    check(false, "Zajęte zespoły");
  }
  const eligible = templates.filter(
    (t) =>
      (tier === "SLICE" ? t === road : t.tier === tier) &&
      (s.duty || t !== road || now(s) === Date.parse(road.start_iso)) &&
      !s.config.disabledCaseIds.includes(t.case_id) &&
      !s.cases.some((c) => c.id === t.case_id) &&
      !t.collision_tags?.some((x) => tags.has(x)) &&
      (!t.truth_seeds || seeds(t).length),
  );
  if (!eligible.length && optional) return;
  const wet = eligible.find((x) => x.case_id.startsWith("SIDE_S06"));
  if (wet && s.world.weather === "HEAVY_RAIN") eligible.push(wet, wet, wet);
  const t = check(choose(s, eligible), "Brak dostępnych zgłoszeń");
  const c = {
    intro: t.iwona_intro,
    id: t.case_id,
    tier: t.tier,
    start: s.clock.isoNow,
    selectedSeedId: t.truth_seeds ? choose(s, seeds(t)).seed_id : null,
    slots: resolve(s, t),
    phase: "SYGNAŁ",
    docs: [],
    flags: {},
    excludedDocs: [],
    silenced: [],
    events: [],
    history: [],
    closed: false,
  };
  c.intro = calendar(t, c)(c.intro);
  s.cases.push(c);
  emitSocial(s, c, "on_open", c.start);
  unlock(c);
  news(
    s,
    "Dyżurny przyjął zgłoszenie • " + t.title,
    "Biuro prasowe prosi o przekazywanie materiałów z miejsca zdarzenia bez publikowania wizerunków.",
  );
  return c;
}
export function refill(s) {
  if (!s.config.sandbox) return;
  for (let i = 0; i < s.team.limits[0]; i++)
    if (!dispatch(s, "MAIN", true)) break;
  for (let i = 0; i < s.team.limits[1]; i++) {
    const count = s.cases.filter((x) => !x.closed && x.tier !== "MAIN").length;
    const micro =
      count >= 2 ||
      (s.cases.some((x) => x.closed && x.tier === "SIDE") &&
        !s.cases.some((x) => !x.closed && x.tier === "MICRO"));
    if (
      !dispatch(s, micro ? "MICRO" : "SIDE", true) &&
      !dispatch(s, micro ? "SIDE" : "MICRO", true)
    )
      break;
  }
}
export function closeCase(s, c) {
  c.closed = true;
  emitSocial(s, c, "on_close:" + outcome(c));
  s.pendingActions = s.pendingActions.filter((a) => a.caseId !== c.id);
  for (const x of c.slots) delete s.world.lockedPois[x.id];
  if (s.config.excludeCompleted) {
    s.config.disabledCaseIds.push(c.id);
    if (c.selectedSeedId) s.config.disabledSeedIds.push(c.selectedSeedId);
  }
  refill(s);
}
export function pressure(s, c, i, p) {
  if (c.flags["press" + i]) return;
  c.flags["press" + i] = true;
  s.team.naczelnikPressureLevel++;
  report(
    s,
    systems.D_presja_pogoda_korki_media.naczelnik_pressure_events[i].message,
  );
  c.deadline =
    now(s) +
    [48, 24, 6][i] * hour * (modifiers(p).naczelnik_deadline_mult ?? 1);
  c.warning = i;
}
export function advanceWorld(s) {
  for (const c of s.cases.filter((x) => !x.closed)) {
    const t = spec(c),
      age = (now(s) - Date.parse(c.start)) / hour;
    if (age >= 4 && s.world.weather === "HEAVY_RAIN" && !c.flags.LAB_OGLEDZINY)
      c.flags.weathered = true;
    for (const e of t.escalation_clock || []) {
      let h = e.hours_from_start ?? e.hours;
      if (e.seed_filter && e.seed_filter !== c.selectedSeedId) continue;
      if (e.seed_filter && h === 36 && s.world.weather === "STORM_BALTIC")
        h += 12;
      if (age < h || c.events.includes(e.event_id || h)) continue;
      c.events.push(e.event_id || h);
      if (
        (e.condition_not_met && c.flags[e.condition_not_met]) ||
        (e.condition_met && !c.flags[e.condition_met])
      )
        continue;
      const eventTime = Date.parse(c.start) + h * hour;
      emitSocial(s, c, "on_escalation", eventTime);
      emitSocial(s, c, "on_escalation:" + (e.event_id || h), eventTime);
      if (t === road) {
        if (e.condition_not_met) c.flags.lost = true;
        else if (!c.flags.PROK_ZAJECIE_POJAZDU_EDR) {
          c.flags.relocated = true;
          for (const a of s.pendingActions)
            if (a.caseId === c.id && a.code === "PROK_ZAJECIE_POJAZDU_EDR")
              a.endIso = iso(Date.parse(a.endIso) + 18 * hour);
        }
      } else {
        if (e.set_flag) c.flags[e.set_flag] = true;
        if (e.node_impact) mutate(s, e.node_impact);
        if (e.report_text)
          report(s, t.title + " • " + calendar(t, c)(e.report_text));
        c.phase = c.phase === "SYGNAŁ" ? "ESKALACJA" : "PUNKT KRYTYCZNY";
      }
    }
    if (c.tier === "MAIN" && age >= 120 && !c.flags.formal) pressure(s, c, 0);
    if (c.deadline && now(s) >= c.deadline) {
      if (c.warning === 0) s.team.suspendedUntil = c.deadline + 48 * hour;
      else mutate(s, { zasoby_wydzialu: -1 });
      c.deadline = null;
    }
  }
  scale(s);
}
export function fresh(o) {
  const start =
    o.sandbox === true ||
    o.tutorialEnabled === false ||
    (Array.isArray(o.disabledCaseIds) &&
      o.disabledCaseIds.includes(tutorial.case_id))
      ? road
      : tutorial;
  const rngSeed = Number.isSafeInteger(o.rngSeed)
    ? o.rngSeed
    : randomInt(2 ** 32);
  const list = (a) =>
    Array.isArray(a) ? a.filter((x) => typeof x === "string") : [];
  const s = {
    schemaVersion: "4.2",
    campaignId: uuid(),
    createdAtReal: new Date().toISOString(),
    revision: 0,
    random: rngSeed,
    rngSeed,
    config: {
      sandbox: o.sandbox === true,
      useRealPoiNames:
        config.useRealPoiNames === true || config.use_real_poi_names === true,
      disabledCaseIds: list(o.disabledCaseIds),
      disabledSeedIds: list(o.disabledSeedIds),
      excludeCompleted: !!o.excludeCompleted,
      tutorialEnabled: start === tutorial,
    },
    clock: { isoNow: start.start_iso, dayIndex: 0, isPausedForReading: true },
    world: {
      weather: weather.find((x) => x.state === o.weather)?.state || "CLEAR",
      activeCityEvents: list(o.events).filter((x) =>
        weather.slice(4).some((v) => v.state === x),
      ),
      cityNodes: Object.fromEntries(
        staff.city_nodes.map((x) => [x.node_id, x.default]),
      ),
      districtTrust: Object.fromEntries(
        [
          "Nowy Port",
          "Chylonia",
          "Obłuże",
          "Sopot",
          "Zaspa",
          "Przymorze",
          "Śródmieście",
          "Wrzeszcz",
        ].map((x) => [x, 0]),
      ),
      lockedPois: {},
      usedInstitutionWarnings: [],
      newsFeed: [],
    },
    team: { players: [], work: {}, naczelnikPressureLevel: 0 },
    board: { pinnedItems: [], links: [], evidenceBlocks: [] },
    cases: [],
    pendingActions: [],
    reports: [],
    interviews: [],
    extra: [],
    auditLog: [],
  };
  scale(s);
  if (s.config.sandbox) {
    refill(s);
    check(s.cases.length, "Brak dostępnych zgłoszeń");
  } else
    dispatch(
      s,
      start === tutorial
        ? "TUTORIAL"
        : s.config.disabledCaseIds.includes(road.case_id)
          ? "MAIN"
          : "SLICE",
    );
  return s;
}

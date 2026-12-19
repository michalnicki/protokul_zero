import fs from "node:fs";
import { randomUUID, randomInt } from "node:crypto";
import { fileURLToPath } from "node:url";
export const dir = fileURLToPath(
  new URL("../../server-data/", import.meta.url),
);
const read = (name) => JSON.parse(fs.readFileSync(dir + name));
export const [staff, catalog, systems, pool, slice, atlas, context, config] = [
  "01",
  "02",
  "03",
  "05",
  "08",
  "places_trojmiasto.json",
  "context.json",
  "config.json",
].map(read);
export const [tutorial, road] = slice.modules,
  weather = systems.D_presja_pogoda_korki_media.weather_and_city_modifiers;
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
export const templates = [
  ...slice.modules,
  ...pool.main_cases,
  ...pool.side_cases.filter((x) => x.case_id !== road.case_id),
  ...pool.micro_interventions.map((x) => ({ ...x, case_id: x.id })),
];
export const spec = (c) => templates.find((x) => x.case_id === c.id);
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
      (p) => !p.locked_by_case && !s.world.lockedPois[p.poi_id],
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
      const label = (f.subcategory || req.slot_key.slice(4)).replaceAll(
          "_",
          " ",
        ),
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
export function dispatch(s, tier) {
  const open = s.cases.filter((c) => !c.closed);
  const tags = open.flatMap((c) => spec(c).collision_tags || []);
  const seeds = (t) =>
    (
      t.truth_seeds ||
      t.mini_seeds?.map((text) => ({ seed_id: text.split(" ")[0] })) ||
      []
    ).filter((x) => !s.config.disabledSeedIds.includes(x.seed_id));
  const type = (t) =>
    t.tier || (t.id ? "MICRO" : t.truth_seeds ? "MAIN" : "SIDE");
  const main = tier === "MAIN";
  if (tier !== "TUTORIAL")
    check(
      open.filter((c) => (c.tier === "MAIN") === main).length <
        s.team.limits[main ? 0 : 1],
      "Zajęte zespoły",
    );
  const pool = templates.filter(
    (t) =>
      type(t) === tier &&
      !s.config.disabledCaseIds.includes(t.case_id) &&
      !s.cases.some((c) => c.id === t.case_id) &&
      !t.collision_tags?.some((x) => tags.includes(x)) &&
      (!(t.truth_seeds || t.mini_seeds) || seeds(t).length),
  );
  const wet = pool.find((x) => x.case_id.startsWith("SIDE_S06"));
  if (wet && s.world.weather === "HEAVY_RAIN") pool.push(wet, wet, wet);
  const t = check(
    tier === "SLICE"
      ? poolForSlice(s)
      : choose(
          s,
          pool.filter(
            (x) => x !== road || now(s) === Date.parse(road.start_iso),
          ),
        ),
    "Brak dostępnych zgłoszeń",
  );
  const intro =
    t === tutorial
      ? t.iwona_intro
      : t === road
        ? context.alerts[1]
        : t.truth_seeds
          ? context.mainIntros[
              templates.filter((x) => x.truth_seeds).indexOf(t)
            ]
          : t.id
            ? t.title
            : context.sideIntros[Number(t.case_id.slice(6, 8)) - 1];
  const c = {
    intro,
    id: t.case_id,
    tier: type(t),
    start: s.clock.isoNow,
    selectedSeedId: choose(s, seeds(t))?.seed_id || null,
    slots: resolve(s, t),
    phase: "SYGNAŁ",
    docs: [],
    flags: {},
    dirty: [],
    silenced: [],
    events: [],
    history: [],
    closed: false,
  };
  s.cases.push(c);
  for (const d of t.documents || [])
    if (d.unlocked_at_start) c.docs.push(d.doc_id);
  news(
    s,
    context.alerts[slice.modules.indexOf(t)] ||
      "Dyżurny przyjął zgłoszenie • " + t.title,
    "Biuro prasowe prosi o przekazywanie materiałów z miejsca zdarzenia bez publikowania wizerunków.",
  );
  return c;
}
function poolForSlice(s) {
  return (
    !s.config.disabledCaseIds.includes(road.case_id) &&
    !s.cases.some((x) => x.id === road.case_id) &&
    road
  );
}
export function closeCase(s, c) {
  c.closed = true;
  for (const x of c.slots) delete s.world.lockedPois[x.id];
  if (s.config.excludeCompleted) {
    s.config.disabledCaseIds.push(c.id);
    if (c.selectedSeedId) s.config.disabledSeedIds.push(c.selectedSeedId);
  }
}
export function pressure(s, c, i) {
  if (c.flags["press" + i]) return;
  c.flags["press" + i] = true;
  s.team.naczelnikPressureLevel++;
  report(
    s,
    systems.D_presja_pogoda_korki_media.naczelnik_pressure_events[i].message,
  );
  c.deadline = now(s) + [48, 24, 6][i] * hour;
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
      if (
        c.selectedSeedId?.startsWith("B") &&
        h === 36 &&
        !c.selectedSeedId.startsWith("B2")
      )
        continue;
      if (
        c.selectedSeedId?.startsWith("B2") &&
        h === 36 &&
        s.world.weather === "STORM_BALTIC"
      )
        h += 12;
      if (age < h || c.events.includes(e.event_id || h)) continue;
      c.events.push(e.event_id || h);
      if (
        (e.condition_not_met && c.flags[e.condition_not_met]) ||
        (e.condition_met && !c.flags[e.condition_met])
      )
        continue;
      if (t === road) {
        if (e.condition_not_met) c.flags.lost = true;
        else if (!c.flags.PROK_ZAJECIE_POJAZDU_EDR) {
          c.flags.relocated = true;
          for (const a of s.pendingActions)
            if (a.caseId === c.id && a.code === "PROK_ZAJECIE_POJAZDU_EDR")
              a.endIso = iso(Date.parse(a.endIso) + 18 * hour);
        }
      } else if (c.tier === "MAIN") {
        if (
          c.selectedSeedId.startsWith("A") &&
          h === 48 &&
          !c.selectedSeedId.startsWith("A3")
        )
          continue;
        if (
          c.selectedSeedId.startsWith("D") &&
          h === 12 &&
          c.flags.KAS_WAZENIE_PLOMBA
        )
          continue;
        if (
          c.selectedSeedId.startsWith("A") &&
          h === 1.5 &&
          (c.flags.PATROL_ZABEZPIECZ || c.flags.PRASA_SPROSTOWANIE)
        )
          continue;
        c.phase = c.phase === "SYGNAŁ" ? "ESKALACJA" : "PUNKT KRYTYCZNY";
      }
    }
    if (c.tier === "MAIN" && age >= 120 && !c.flags.formal) pressure(s, c, 0);
    if (!t.documents && c.tier === "SIDE") {
      if (age >= 24) c.phase = "ESKALACJA";
      if (age >= 72) c.phase = "PUNKT KRYTYCZNY";
    }
    if (c.deadline && now(s) >= c.deadline) {
      if (c.warning === 0) s.team.suspendedUntil = c.deadline + 48 * hour;
      else mutate(s, { zasoby_wydzialu: -1 });
      c.deadline = null;
    }
    if (!t.documents && age >= 168) {
      c.phase = "ROZWIĄZANIE BEZ GRACZA";
      mutate(s, { [t.city_node_impacts?.[0] || "zaufanie_dzielnic"]: -1 });
      closeCase(s, c);
    }
  }
  scale(s);
}
export function fresh(o) {
  const start =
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
    schemaVersion: "4.1",
    campaignId: uuid(),
    createdAtReal: new Date().toISOString(),
    revision: 0,
    random: rngSeed,
    rngSeed,
    config: {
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

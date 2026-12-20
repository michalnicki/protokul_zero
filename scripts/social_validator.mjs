import fs from "node:fs";
import path from "node:path";
import { fold } from "../backend/m04/social_db.mjs";

const blacklist = [
  "w dzisiejszych czasach",
  "warto pamiętać",
  "nie zapominajmy",
  "nie da się ukryć",
  "w obliczu",
  "to doskonała okazja",
  "razem możemy",
  "razem zadbajmy",
  "zadbajmy wspólnie",
  "w trosce o",
  "odkryj magię",
  "wyjątkowa oferta",
  "sprawdź naszą ofertę",
  "zapraszamy do skorzystania",
  "skorzystaj już dziś",
  "najwyższa jakość",
  "co o tym sądzicie",
  "co o tym myślicie",
  "czyż nie",
  "czyżby to",
  "dajcie znać w komentarzach",
  "kto z nas nie",
  "jako model językowy",
  "as an ai",
  "podsumowując",
  "to nie tylko",
  "czy kiedykolwiek zastanawialiście",
  "w sercu trójmiasta",
  "kochani mieszkańcy",
];
export function reject(code) {
  throw Object.assign(Error(code), { reason: code });
}
export function ensure(ok, code = "format") {
  if (!ok) reject(code);
}
const words = (s) => fold(s).split(" ").filter(Boolean);
const has = (s, phrase) => (" " + s + " ").includes(" " + phrase + " ");
const strings = (x) =>
  typeof x === "string"
    ? [x]
    : x && typeof x === "object"
      ? Object.values(x).flatMap(strings)
      : [];
const grams = (s, n = 3) => {
  const a = words(s),
    k = Math.min(n, a.length),
    set = new Set();
  if (k)
    for (let i = 0; i + k <= a.length; i++)
      set.add(a.slice(i, i + k).join(" "));
  return set;
};
export class Similarity {
  constructor() {
    this.index = new Map();
    this.sizes = [];
  }
  duplicate(text, insert = false) {
    const g = grams(text),
      id = this.sizes.length,
      seen = new Map();
    for (const term of g) {
      const ids = this.index.get(term) ?? [];
      if (!insert)
        for (const i of ids) {
          const common = (seen.get(i) || 0) + 1;
          if (common / (this.sizes[i] + g.size - common) > 0.65) return true;
          seen.set(i, common);
        }
      if (insert) {
        ids.push(id);
        this.index.set(term, ids);
      }
    }
    if (insert) this.sizes.push(g.size);
    return false;
  }
  add(text) {
    this.duplicate(text, true);
  }
}
function file(root, n) {
  const list = fs
    .readdirSync(root)
    .filter(
      (x) =>
        x === n ||
        x === n + ".json" ||
        (x.startsWith(n + "_") && x.endsWith(".json")),
    );
  ensure(list.length === 1, "context");
  return JSON.parse(
    fs.readFileSync(path.join(root, list[0]), "utf8").replace(/^\uFEFF/, ""),
  );
}
export const surname = (s) => fold(s).replace(/(sk|ck|dzk)[ia]$/, "$1i");
export function loadBlacklist(file) {
  return file
    ? fs
        .readFileSync(file, "utf8")
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean)
    : [];
}
export function context(root, extra = []) {
  const a = file(root, "11"),
    b = file(root, "12"),
    staff = file(root, "01"),
    profiles = file(root, "10");
  const cases = [...a.modules, ...b.side_cases, ...b.micro_interventions];
  const places = JSON.parse(
    fs.readFileSync(path.join(root, "places_trojmiasto.json"), "utf8"),
  ).places;
  const weather = file(
    root,
    "03",
  ).D_presja_pogoda_korki_media.weather_and_city_modifiers.map((x) => x.state);
  const actions = file(root, "02").institutions.flatMap((i) =>
    i.actions.map((x) => x.action_id),
  );
  const aliases = new Set(),
    phrases = new Set(),
    reserved = new Set(),
    modules = new Map();
  function reserve(s) {
    for (const word of words(s)) reserved.add(surname(word));
  }
  function names(x) {
    if (!x || typeof x !== "object") return;
    for (const [k, v] of Object.entries(x)) {
      if (
        /^(?:name|full_name|surname|title|old|new|culprit|required_culprit|valid_culprit_aliases)$/.test(
          k,
        )
      )
        strings(v).forEach(reserve);
      else names(v);
    }
  }
  names([staff, profiles, cases]);
  for (const t of cases) {
    modules.set(t.case_id, t);
    const side = /^SIDE_S(\d+)_/.exec(t.case_id);
    if (side) modules.set("S-" + side[1], t);
    for (const variant of [t, ...(t.truth_seeds || [])]) {
      const v = variant.prosecutor_validation || {};
      for (const alias of strings([
        v.valid_culprit_aliases,
        v.required_culprit,
        variant.culprit,
        variant.server_truth?.culprit,
      ])) {
        if (fold(alias).length >= 3) aliases.add(fold(alias));
        reserve(alias);
      }
      for (const text of strings([
        variant.server_truth,
        variant.summary,
        v.charge_keywords,
      ])) {
        if (words(text).length >= 4)
          for (const g of grams(text, 5)) phrases.add(g);
      }
    }
  }
  const banned = [...blacklist, ...extra].map(fold).filter(Boolean);
  function spoiler(text, ignoreRole = false) {
    const f = fold(text);
    if (!ignoreRole && /\bsprawc[aey]\b/.test(f)) return true;
    if (
      /\b(?:winny|winna|winnym|zabil[a]?|zamordowal[a]?|morderc[aey]|zlecil[a]? zabojstwo|to on zrobil|to ona zrobila|przyznal[a]? sie do winy|zatuszowal[a]?|sfalszowal[a]?|ukradl[a]?|wyludzil[a]?)\b/.test(
        f,
      )
    )
      return true;
    for (const a of aliases) if (has(f, a)) return true;
    for (const n of [4, 5])
      for (const gram of grams(f, n)) if (phrases.has(gram)) return true;
    return false;
  }
  return {
    cases,
    modules,
    places,
    pois: new Map(places.map((p) => [p.poi_id, p])),
    reserved,
    spoiler,
    banned,
    weather,
    actions,
  };
}
export function quality(text, ctx, { short = false, gender } = {}) {
  ensure(
    typeof text === "string" &&
      text.trim().length >= (short ? 2 : 12) &&
      text.length <= (short ? 190 : 480) &&
      words(text).length >= (short ? 1 : 3) &&
      !/[<>{}\x00-\x08]/.test(text),
    "format",
  );
  const f = fold(text);
  ensure(!ctx.spoiler(text), "spoiler");
  ensure(
    !/\b(?:jaki jest sens|czy to tak wiele|czy to naprawde tak wiele|komu z nas|kto by pomyslal|czyz to nie|czy naprawde musimy|czy naprawde tak trudno|jak dlugo jeszcze bedziemy)\b/.test(
      f,
    ),
    "cliche",
  );
  ensure(
    !ctx.banned.some((x) => has(f, x)) &&
      (text.match(/[—–]/g) || []).length < 2 &&
      (text.match(/#/g) || []).length <= 2 &&
      !/(\?{3}|!{4}|https?:\/\/|www\.)/i.test(text),
    "cliche",
  );
  ensure(
    text
      .trim()
      .split(/[.?!…]+(?:\s+|$)/u)
      .filter(Boolean).length <= 3,
    "length",
  );
  const bad = gender === "K" ? /lem$/ : gender === "M" ? /lam$/ : null;
  if (bad)
    ensure(
      !words(text).some(
        (w) =>
          /^(?:by|mia|widzia|jecha|chcia|znalaz|wroci|kup[iy]|slysz[a]|zostawi|dosta|pyta|czeka|szuka|pis[a]|spotka|zrobi|posz|przejecha|probow[a]|zgubi|st[a])(?:lem|lam)$/.test(
            w,
          ) && bad.test(w),
      ),
      "gender",
    );
}
export function references(p, ctx, authors, groups) {
  ensure(
    authors.has(p.author_id) &&
      groups.has(p.group_id) &&
      (!p.poi_id || ctx.pois.has(p.poi_id)) &&
      (p.comments || []).every((x) => !x.author_id || authors.has(x.author_id)),
    "reference",
  );
  const t = ctx.modules.get(p.case_id);
  ensure(!p.case_id || t, "case");
  if (p.trigger_type.startsWith("ON_")) ensure(t, "case");
  ensure(
    p.seed_id == null || t?.truth_seeds?.some((x) => x.seed_id === p.seed_id),
    "seed",
  );
  if (p.layer === "generated") {
    ensure(p.poi_id && ctx.pois.has(p.poi_id), "reference");
    ensure(
      p.city === ctx.pois.get(p.poi_id).city &&
        p.district === ctx.pois.get(p.poi_id).district,
      "location",
    );
    ensure(!t?.truth_seeds?.length || p.seed_id, "seed");
    ensure(
      t
        ? [
            "PRE_CASE",
            "ON_OPEN",
            "ON_PLAYER_ACTION",
            "ON_ESCALATION",
            "ON_CLOSE",
          ].includes(p.trigger_type)
        : ["WEATHER", "BACKGROUND"].includes(p.trigger_type),
      "trigger",
    );
    ensure(
      Number.isFinite(p.publish_at_hour) && Math.abs(p.publish_at_hour) <= 168,
      "time",
    );
    if (p.trigger_type === "PRE_CASE") ensure(p.publish_at_hour <= -1, "time");
    if (p.trigger_type === "ON_CLOSE")
      ensure(
        ["strong", "weak", "dismissed"].includes(p.trigger_value),
        "trigger",
      );
    if (p.trigger_type === "ON_ESCALATION")
      ensure(
        t.escalation_clock?.some(
          (e) => !e.seed_filter || e.seed_filter === p.seed_id,
        ),
        "trigger",
      );
    if (p.trigger_type === "ON_PLAYER_ACTION")
      ensure(
        [
          ...ctx.actions,
          "quiet",
          "sirens",
          "inspect",
          "camera",
          "observe",
          "statement",
          "on_leak",
          ...(t.choices || []).map((x) => x.id),
        ].includes(p.trigger_value),
        "trigger",
      );
    if (p.trigger_type === "WEATHER")
      ensure(ctx.weather.includes(p.weather_req), "weather");
  }
}
export function validateBatch(rows, ctx, authors, groups, index, replies) {
  const local = new Similarity();
  for (const p of rows) {
    references(p, ctx, authors, groups);
    quality(p.content, ctx, { gender: authors.get(p.author_id).gender });
    ensure(
      !index.duplicate(p.content) && !local.duplicate(p.content),
      "duplicate",
    );
    local.add(p.content);
    const ids = new Set([p.author_id]);
    for (const c of p.comments || []) {
      ensure(!ids.has(c.author_id), "reference");
      ids.add(c.author_id);
      quality(c.text, ctx, {
        short: true,
        gender: authors.get(c.author_id).gender,
      });
      if (words(c.text).length >= 6) {
        ensure(
          !replies?.duplicate(c.text) && !local.duplicate(c.text),
          "duplicate",
        );
        local.add(c.text);
      }
    }
    ensure(
      !ctx.spoiler([p.content, ...p.comments.map((x) => x.text)].join(" ")),
      "spoiler",
    );
  }
}

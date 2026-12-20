import { fold, digest } from "../backend/m04/social_db.mjs";
import { ensure, surname } from "./social_validator.mjs";

const split = (s) => s.split("|");
const cities = ["Gdańsk", "Gdynia", "Sopot"];
const given = [
  "Ada Agata Adrianna Alicja Alina Anna Beata Celina Dagmara Daria Dorota Edyta Eliza Emilia Ewa Gabriela Hanna Iga Irena Izabela Jagoda Joanna Julia Justyna Kamila Karolina Katarzyna Kinga Klaudia Krystyna Laura Lena Lidia Łucja Magdalena Małgorzata Marta Martyna Milena Monika Natalia Nina Olga Patrycja Paulina Renata Róża Sandra Sylwia Teresa Urszula Wiktoria Zofia".split(
    " ",
  ),
  "Adam Adrian Albert Aleksander Andrzej Antoni Artur Bartosz Błażej Bogdan Cezary Cyprian Damian Daniel Dariusz Dawid Dominik Emil Filip Franciszek Grzegorz Hubert Ignacy Igor Jacek Jakub Jan Jarosław Jerzy Kacper Karol Krzysztof Leon Leszek Łukasz Maciej Marcin Marek Mateusz Michał Miłosz Norbert Oskar Patryk Paweł Piotr Rafał Robert Sebastian Szymon Tadeusz Tomasz Witold Wojciech".split(
    " ",
  ),
];
const family =
  "Bielecki Borowski Banach Brzeziński Błaszczyk Bukowski Chmielewski Cichy Chojnacki Cieślak Czech Czajka Dębski Duda Dudek Dziedzic Filipiak Frąckowiak Gajda Gajewski Gawlik Głowacki Górski Górecki Grabowski Graczyk Grzelak Hajduk Herman Jabłoński Jankowski Janik Jasiński Kaczmarek Kania Kędziora Klimek Kłos Kocur Konarski Kopacz Kosiński Kot Kozak Kozioł Krajewski Król Krupa Krysiak Kucharski Kulesza Kwiatkowski Leśniak Lewandowski Lis Lisowski Łuczak Mach Malinowski Mazur Mazurek Michalak Milewski Młynarczyk Morawski Mróz Musiał Nawrocki Nowicki Olejnik Orłowski Ostrowski Pawlak Pawlik Piątek Pietrzak Piotrowski Polak Przybylski Raczkowski Rogowski Romanowski Rutkowski Sadowski Sikora Sokołowski Sołtys Stasiak Stępień Szczepański Szewczyk Szymański Tomaszewski Urbaniak Walczak Wesołowski Wilk Witek Witkowski Włodarczyk Wolski Woźniak Wysocki Zieliński Ziółkowski Żak Żukowski".split(
    " ",
  );
const interests = split(
  "rower|szachy|działka|chór|biegi|pływanie|siatkówka|pies|koty|wędkarstwo|żagle|autobusy|fotografia analogowa|planszówki|szukanie bursztynu|hokej|kibicowanie|pieczenie chleba|taniec|szycie|komiksy|teatr|płyty winylowe|historia osiedla|gotowanie|majsterkowanie|wspinaczka|kajaki|morsowanie|stare auta|ptaki|rolki|joga|kryminały|gitara|rośliny|lokalne koncerty",
);
const routines = split(
  "na zmiany w logistyce|opieka nad bliskim|studia zaoczne|praca w sklepie|własny warsztat|opieka nad przedszkolakiem|praca z domu|dojazdy na uczelnię|gastronomia|dyżury w szpitalu|praca w szkole|praca na kolei|remont mieszkania|nocne zmiany|usługi na własny rachunek|dzielenie mieszkania|praca na morzu|praca w biurze|kurs zawodowy|praca w terenie|dwa koty w domu|codzienne dojazdy SKM|praca w hotelu|praca w porcie",
);
const voices = split(
  "oszczędnie, suche fakty|lekka autoironia|krótkie zdania bez emotek|bez wielkich liter, skróty z telefonu|rzeczowo, pełne zdania|rubasznie ale bez przekleństw|ciepło, nieufnie do plotek|wtrącenia w nawiasach|bezpośrednio, czasem literówka|nieśmiało|precyzyjnie, lokalne skróty|obserwacje z boku, suchy humor|zaczepnie, po sąsiedzku",
);
const angles = split(
  "własna drobna wpadka|zmiana planu|zasłyszany szczegół do sprawdzenia|korekta czyjejś informacji|ktoś obiecał i nie przyszedł|znaleziona rzecz|drobna przysługa|koszt lub godzina|powrót po przerwie|skutek dla pracy|spotkanie w kolejce|niedopowiedzenie|przypadkowe zdjęcie bez twarzy|praktyczna prośba|mała satysfakcja|dziwne zachowanie urządzenia|porównanie z zeszłym tygodniem|sprzeczne godziny otwarcia|nietrafiony zakup|zmiana trasy|nieoczekiwany hałas|rozmowa z obsługą|wspólny dojazd|błędny adres|ktoś pomylił dni|nieudana rezerwacja|pomoc od obcej osoby|pierwszy raz w okolicy|zasłyszane w autobusie|opieka nad dzieckiem|kolejny raz ten sam kłopot|wyjazd o świcie|czekanie na odbiór|kwestia dostępności schodów|załatwione w pięć minut|kłopot po zmianie grafiku",
);
const stories = [
  ["Estakada, korek po wyjeździe z portu", "Gdynia", "Obłuże"],
  ["mecz i powrót kibiców", "Gdańsk", "Letnica"],
  ["mecz juniorów, zgubione rzeczy", "Gdynia", "Redłowo"],
  ["zmiana w stoczni i objazdy", "Gdańsk", "Młode Miasto"],
  ["okno odbioru towaru z portu", "Gdynia", "Port"],
  ["opóźnienia SKM i przesiadki"],
  ["zagubiony pies"],
  ["awaria biletomatu"],
  ["przesuwany remont chodnika"],
  ["spór o parkowanie pod blokiem"],
  ["brak wody po naprawie"],
  ["wymiana książek"],
  ["kto zaopiekuje się kotem"],
  ["sąsiedzka wyprzedaż"],
  ["błędny paczkomat"],
  ["zagubione klucze"],
  ["poszukiwanie dawnego lokalu"],
  ["hałas na podwórku"],
  ["rower przy stojaku"],
  ["zajęcia dla dzieci"],
  ["nieodebrane meble"],
  ["niedziałająca winda"],
  ["ogłoszenie o wspólnym transporcie"],
  ["pomyłka w rozkładzie"],
  ["ptak w potrzebie"],
  ["drobne naprawy po przeprowadzce"],
  ["próba zespołu w piwnicy"],
  ["ucieczka papugi"],
  ["powrót nocnym autobusem"],
];
const weatherTopics = {
  HEAVY_RAIN: "ulewa",
  STORM_BALTIC: "sztorm",
  FROST_WINTER: "przymrozek",
  DERBY_MATCH_DAY: "dzień derbów",
  ESTAKADA_REPAIR: "naprawa Estakady",
};
const actions = {
  inspect: "oględziny w okolicy",
  camera: "pytają o nagrania",
  sirens: "przyjazd na sygnale",
  quiet: "rozpytują sąsiadów",
  PROK_PRZESZUKANIE: "przeszukanie",
  PROK_BLOKADA_AML: "wstrzymana płatność, bez danych bankowych",
  SG_ZASTRZEZENIE_PROM:
    "wstrzymanie odprawy promowej, zamieszanie przy wjeździe",
  PATROL_ZABEZPIECZ: "ograniczenie dostępu do terenu",
  on_leak: "niepotwierdzony przeciek do prasy",
  statement: "krótki komunikat policji",
};
const int = (key, n) => parseInt(digest(String(key)).slice(0, 8), 16) % n;
const pick = (arr, key) => arr[int(key, arr.length)];
export const gender = (a) =>
  a.layer === "institution_media" || a.layer === "case_osint"
    ? "neutralnie"
    : /a$/i.test(a.name.split(" ")[0])
      ? "K"
      : "M";
export function residents(existing, ctx, count) {
  const ids = new Set(existing.map((a) => a.id)),
    handles = new Set(existing.map((a) => fold(a.handle))),
    names = new Set(existing.map((a) => fold(a.name)));
  const last = family.filter((x) => !ctx.reserved.has(surname(x))),
    pool = ctx.places.filter((p) => cities.includes(p.city));
  const added = [];
  for (let i = 0; added.length < count && i < 20000; i++) {
    const g = i % 2,
      first = pick(given[g], "first" + i),
      base = pick(last, "last" + i);
    if (!base) break;
    const name =
      first +
      " " +
      (g ? base : base.replace(/(sk|ck)i$/, "$1a").replace(/chy$/, "cha"));
    const [f, l] = fold(name).split(" "),
      handle =
        "@" +
        [
          f + "." + l,
          l + "_" + f.slice(0, 2),
          f.slice(0, 1) + "_" + l + (10 + int(i, 89)),
          f + (10 + int(i, 89)) + "." + l.slice(0, 3),
        ][int("h" + i, 4)];
    const id = "RES_" + digest(name);
    if (
      names.has(fold(name)) ||
      handles.has(fold(handle)) ||
      ids.has(id) ||
      ctx.reserved.has(surname(name.split(" ")[1])) ||
      ctx.spoiler(name)
    )
      continue;
    const p = pick(pool, "p" + i),
      firstTag = pick(interests, i),
      second = pick(
        interests.filter((x) => x !== firstTag),
        "t" + i,
      );
    added.push({
      id,
      name,
      handle,
      layer: "crowd_generated",
      city: p.city,
      district: p.district,
      gender: g ? "M" : "K",
      tags: [firstTag, second],
      routine: pick(routines, "r" + i),
      color: "#" + digest(name).slice(0, 6),
      initials: name
        .split(" ")
        .map((w) => w[0])
        .join(""),
    });
    names.add(fold(name));
    handles.add(fold(handle));
    ids.add(id);
  }
  ensure(added.length === count, "profiles");
  return added;
}
const voice = (a) => ({
  rodzaj: a.gender,
  styl: pick(voices, a.id),
  zajecie: a.routine,
  zainteresowania: a.tags.slice(0, 2),
});
export function profileJobs(people) {
  const jobs = [];
  for (let i = 0; i < people.length; i += 10) {
    const batch = people.slice(i, i + 10);
    jobs.push({
      people: batch,
      brief: batch.map((p, j) => ({
        i: j,
        ...voice(p),
        dzielnica: p.district,
      })),
    });
  }
  return jobs;
}
function theme(t) {
  const intro = fold(t.iwona_intro);
  const topics = [
    ["port|kontener|armator", "transport w porcie"],
    ["skm|peron|kolej", "dojazd pociągiem"],
    ["faktur|bank|przelew", "płatność za usługę"],
    ["nocleg|hotel", "nocleg"],
    ["samoch|pojazd|auto", "ruch samochodów"],
    ["pacjen|szpital", "wizyta w przychodni"],
    ["budow|remont", "roboty w okolicy"],
    ["sklep|sprzed", "zakupy"],
    ["bar |lokal|restaur", "lokal usługowy"],
    ["mieszkan|blok", "życie w bloku"],
    ["firm|pracow", "godziny pracy firmy"],
    ["plaz|morze", "spacer nad wodą"],
  ];
  return (
    topics.find(([re]) => new RegExp(re).test(intro))?.[1] ||
    "zwykły ruch w okolicy"
  );
}
// Restrict scenario context to a vocabulary of everyday objects. Never send
// a document, name, private identifier, witness quote or truth text to a model.
const mundane = [
  ["bram", "kolejka przy wjeździe"],
  ["parking|postoj", "miejsce do parkowania"],
  ["prom|odpraw", "odprawa i czekanie"],
  ["faktur|platnos|przelew", "termin rozliczeń"],
  ["magazyn|palet|ladun", "rozładunek i dostawa"],
  ["kawiarn|stolik|restaur", "rezerwacja stolika"],
  ["recepc|hotel", "meldunek i klucze"],
  ["warsztat|napraw", "odbiór po naprawie"],
  ["budow|rusztow", "dojście obok budowy"],
  ["lekar|szpital|przychod", "kolejka do rejestracji"],
  ["klatk|domofon|wind", "wejście do budynku"],
  ["peron|przystan|autobus", "przesiadka"],
  ["bilet|karnet", "zakup biletu"],
  ["sklep|paragon", "zwrot zakupu"],
  ["przesyl|kurier|paczk", "odbiór przesyłki"],
  ["rower", "stojak na rowery"],
  ["portier|ochron", "zmiana przy wejściu"],
  ["zmian|dyzur", "godziny zmian"],
  ["tramwaj", "kursy tramwajów"],
  ["telefon|infolini", "godziny kontaktu"],
  ["zlecen|umow", "umawianie terminu usługi"],
];
function aspects(t, variant) {
  const vocabulary = fold(
    [
      t.iwona_intro,
      ...[...(t.documents || []), ...(variant?.seed_documents || [])].map(
        (d) => d.raw_text,
      ),
    ].join(" "),
  );
  return mundane
    .filter(([pattern]) => new RegExp(pattern).test(vocabulary))
    .map(([, label]) => label);
}
function reaction(t, seed, k, ctx) {
  const escalation = t.escalation_clock?.some(
    (e) => !e.seed_filter || e.seed_filter === seed,
  );
  const cycle = [
    "pre",
    "open",
    "pre",
    "action",
    "pre",
    "escalation",
    "open",
    "strong",
    "pre",
    "action",
    "weak",
    "open",
    "escalation",
    "pre",
    "dismissed",
    "action",
  ];
  const kind = cycle[k % cycle.length];
  if (kind === "pre")
    return [
      "PRE_CASE",
      null,
      "przed zdarzeniem, klient, sąsiad lub firma. Zwyczaj, godziny, codzienny rytm, drobny szczegół do późniejszego porównania. Bez policji, plotek i przestępstw",
    ];
  if (kind === "action") {
    if (t.choices?.length)
      return [
        "ON_PLAYER_ACTION",
        t.choices[Math.floor(k / cycle.length) % t.choices.length].id,
        "świadek końca interwencji, bez przesądzania skutków",
      ];
    const codes = Object.keys(actions)
      .filter(
        (x) => x !== "SG_ZASTRZEZENIE_PROM" || theme(t).includes("porcie"),
      )
      .filter(
        (x) => !x.includes("_") || x === "on_leak" || ctx.actions.includes(x),
      );
    const code =
      codes[
        (Math.floor(k / cycle.length) * 3 +
          [3, 9, 15].indexOf(k % cycle.length)) %
          codes.length
      ];
    return [
      "ON_PLAYER_ACTION",
      code,
      actions[code] +
        (code === "PATROL_ZABEZPIECZ" && theme(t).includes("porcie")
          ? ", ograniczenie wjazdu do portu"
          : ""),
    ];
  }
  if (kind === "escalation" && escalation)
    return [
      "ON_ESCALATION",
      null,
      pick(
        [
          "spór sąsiadów o plotkę",
          "ktoś skasował wpis, pozostały odpowiedzi",
          "lokalni dziennikarze dopytują",
          "sprostowanie po kolejnym zdarzeniu",
        ],
        k,
      ),
    ];
  if (
    kind === "open" ||
    kind === "escalation" ||
    (t.choices && kind !== "dismissed")
  )
    return [
      "ON_OPEN",
      null,
      pick(
        [
          "pierwsza relacja przechodnia",
          "pytanie o krążący filmik",
          "niepewna obserwacja z okna",
          "ruch służb, różne wersje sąsiadów",
        ],
        k,
      ),
    ];
  return [
    "ON_CLOSE",
    kind,
    "lokalna wiadomość, " +
      {
        strong: "wniosek skierowany do sądu, bez wyroku",
        weak: "słaby materiał, wniosek nie obronił się",
        dismissed: t.choices
          ? "interwencja zakończona"
          : "sprawa zakończona bez oskarżenia",
      }[kind],
  ];
}

// The model writes dialogue only. IDs, the variant, place, time and visibility
// never come from the answer. One request keeps an entire local thread together.
export function plan(ctx, authors, groups, target, ratio) {
  const population = [...authors.values()],
    people = population.filter(
      (p) => p.layer?.startsWith("crowd") || p.layer === "neighbour_core",
    );
  const locations = ctx.places.filter((p) => cities.includes(p.city));
  const media = population.filter((a) => a.layer === "institution_media");
  const news = groups.find((g) => /wiadomo/i.test(g.name));
  const local = new Map(),
    businesses = new Map(),
    details = new Map();
  for (const poi of locations) {
    const city = people.filter((p) => p.city === poi.city);
    const nearby = city.filter((p) => p.district === poi.district);
    local.set(
      poi.poi_id,
      nearby.length >= 6 ? [...city, ...nearby, ...nearby, ...nearby] : city,
    );
  }
  for (const t of ctx.cases) {
    for (const variant of t.truth_seeds || [null]) {
      const key = t.case_id + "/" + (variant?.seed_id || "");
      details.set(key, aspects(t, variant));
    }
    const source = fold(
      JSON.stringify([t.iwona_intro, t.documents, t.interviews]),
    );
    businesses.set(
      t,
      population.filter(
        (a) =>
          a.layer === "case_osint" &&
          source.includes(fold(a.name)) &&
          !ctx.spoiler(a.name),
      ),
    );
  }
  const rows = [],
    jobs = [],
    speakers = new Map();
  const total = Math.round(target * ratio);
  function put(
    i,
    place,
    topic,
    at,
    {
      t,
      seed,
      kind = "BACKGROUND",
      value = null,
      weather = null,
      turn = 0,
      thread,
      stage,
    } = {},
  ) {
    const id = "GEN_" + digest([target, ratio, t ? "c" : "b", i].join("/"));
    const residents = local.get(place.poi_id);
    const close = kind === "ON_CLOSE";
    const company =
      kind === "PRE_CASE" && businesses.get(t)?.length && turn % 3 === 0
        ? pick(businesses.get(t), id)
        : null;
    const origin = thread && pick(residents, thread);
    const other =
      thread &&
      pick(
        residents.filter((a) => a !== origin),
        thread + "other",
      );
    // The trigger fires at one instant. One bulletin per outcome is enough,
    // followed by local voices rather than several identical headlines.
    const event =
      kind.startsWith("ON_") && JSON.stringify([t.case_id, seed, kind, value]);
    const used = speakers.get(event) ?? new Set();
    const bulletin = close && !used.size && media.length > 0;
    const fresh = residents.filter((a) => !used.has(a.id));
    const author =
      company ||
      (bulletin
        ? pick(media, id)
        : thread
          ? stage === 1
            ? other
            : origin
          : pick(fresh.length ? fresh : residents, id));
    if (event) {
      used.add(author.id);
      speakers.set(event, used);
    }
    if (close && !bulletin)
      topic = topic.replace(
        "lokalna wiadomość",
        "reakcja mieszkańca na wiadomość",
      );
    const group =
      (bulletin && news) || groups.find((g) => g.city === place.city);
    ensure(group && author, "reference");
    const replies = [],
      count = close ? 3 + int(id, 3) : thread ? 1 + int(id, 2) : int(id, 4);
    const candidates = [...new Set(residents)].filter(
      (a) => a.id !== author.id,
    );
    let elapsed = 0;
    for (let j = 0; j < count; j++) {
      const returning =
        thread && j === 0 ? (stage === 1 ? origin : other) : null;
      const [a] = candidates.splice(
        returning
          ? candidates.indexOf(returning)
          : int(id + j, candidates.length),
        1,
      );
      ensure(a, "profiles");
      elapsed += 1 + int(id + "offset" + j, close ? 12 : 65);
      replies.push({ author_id: a.id, offset_min: elapsed });
    }
    const p = {
      id,
      author_id: author.id,
      group_id: group.id,
      city: place.city,
      district: place.district,
      poi_id: place.poi_id,
      publish_at_hour: at,
      case_id: t?.case_id ?? null,
      seed_id: seed ?? null,
      trigger_type: kind,
      trigger_value: value,
      weather_req: weather,
      likes: Math.floor(
        (int(id + "likes", 100) / 100) ** 3 * (close ? 460 : 65),
      ),
      shares: close ? int(id, 70) : int(id, 7),
      layer: "generated",
      comments: replies,
    };
    const style = (a) =>
      a.layer === "crowd_generated"
        ? voice(a)
        : {
            rodzaj: a.gender,
            zainteresowania: a.tags_json
              ? JSON.parse(a.tags_json)
                  .filter((tag) => interests.includes(tag))
                  .slice(0, 2)
              : undefined,
            styl:
              a.layer === "case_osint"
                ? "konto firmy lub klienta"
                : a.layer === "institution_media"
                  ? "redakcja Po Drodze"
                  : pick(voices, a.id),
          };
    const detail = t && pick(details.get(t.case_id + "/" + (seed || "")), id);
    rows.push({
      p,
      brief: {
        watek: detail || undefined,
        kto: style(author),
        miejsce: place.real_name,
        adres: place.address,
        dzielnica: place.district,
        miasto: place.city,
        temat: topic,
        okolicznosc: t ? theme(t) : undefined,
        etap: stage,
        detal: pick(angles, id),
        odpowiedzi: replies.map((x) => style(authors.get(x.author_id))),
      },
    });
  }
  function flush(thread = false) {
    if (!rows.length) return;
    jobs.push({
      thread,
      posts: rows.map((r) => r.p),
      brief: rows.map((r, i) => ({ i, ...r.brief })),
    });
    rows.length = 0;
  }
  const anchors = ctx.cases.map((t) => {
    const slots = t.slot_requirements || [],
      preferred = slots
        .map((x) => ctx.pois.get(x.preferred_anchor))
        .filter((p) => p && local.has(p.poi_id));
    const matching = locations.filter((p) =>
      slots.some(
        (x) =>
          (x.city === p.city && x.category === p.category) ||
          x.fallback?.district === p.district,
      ),
    );
    return preferred.length
      ? preferred
      : matching.length
        ? matching
        : locations.filter(
            (p) =>
              fold(t.iwona_intro).includes(fold(p.district)) ||
              fold(t.iwona_intro).includes(fold(p.city)),
          );
  });
  for (let i = 0; i < total; i++) {
    const ix = i % ctx.cases.length,
      t = ctx.cases[ix],
      variants = t.truth_seeds || [],
      turn = Math.floor(i / ctx.cases.length);
    const seed = variants[turn % variants.length]?.seed_id ?? null;
    const [kind, value, topic] = reaction(
      t,
      seed,
      Math.floor(turn / (variants.length || 1)),
      ctx,
    );
    const port = value === "SG_ZASTRZEZENIE_PROM";
    const place = pick(
      port
        ? locations.filter((p) => /port/i.test(p.district))
        : anchors[ix].length
          ? anchors[ix]
          : locations,
      t.case_id + (seed || "") + (turn % 3),
    );
    put(
      i,
      place,
      topic,
      kind === "PRE_CASE" ? -1 - int("pre" + i, 10021) / 60 : 0,
      { t, seed, kind, value, turn },
    );
    if (rows.length === 4) flush();
  }
  flush();
  const cityTotal = target - total;
  for (let i = 0, b = 0; i < cityTotal; b++) {
    const n = Math.min(4, cityTotal - i);
    if (b % 4 === 0 && n === 4) {
      const [topic, city, district] = stories[(b / 4) % stories.length];
      const options = locations.filter((x) => !city || x.city === city),
        pool = options.filter((p) => p.district === district);
      const place = pick(pool.length ? pool : options, "place" + b);
      const span = 72 + int("span" + b, 49),
        start = -168 + int("start" + b, 337 - span);
      const thread = "thread" + b;
      for (let j = 0; j < n; j++)
        put(
          i++,
          place,
          topic,
          start + [0, 4 + int(b, 13), 34 + int(b, 22), span][j],
          { thread, stage: j },
        );
      flush(true);
    } else {
      for (let j = 0; j < n; j++, i++) {
        const weather =
          i % 11 === 5
            ? pick(
                ctx.weather.filter((x) => x !== "CLEAR"),
                "weather" + i,
              )
            : null;
        const place = pick(
          weather === "ESTAKADA_REPAIR"
            ? locations.filter((x) => x.city === "Gdynia")
            : locations,
          "p" + i,
        );
        const topic = weather
          ? weatherTopics[weather] || weather
          : pick(
              [
                "drobna sprawa w okolicy",
                "dziś po pracy",
                "dojazd",
                "lokalna usługa",
                "hobby autora",
                "ogłoszenie sąsiedzkie",
                "dzień wolny",
                "drobiazg z życia",
                "wspomnienie o miejscu",
                "zwykły zakup",
                "życie w bloku",
                "lokalny sport",
                "coś z drogi do domu",
                "spotkanie znajomych",
              ],
              i,
            );
        put(
          i,
          place,
          topic,
          Math.round((-168 + (336 * i) / Math.max(1, cityTotal - 1)) * 60) / 60,
          { kind: weather ? "WEATHER" : "BACKGROUND", weather },
        );
      }
      flush();
    }
  }
  return jobs;
}

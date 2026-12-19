import {
  check,
  line,
  choose,
  scale,
  active,
  advanceWorld,
  uuid,
  now,
  hour,
  iso,
  systems,
  weather,
  catalog,
  slice,
  context,
  tutorial,
  road,
  spec,
  dispatch,
  closeCase,
  pressure,
  mutate,
  news,
  report,
  norm,
  poi,
  place,
  distance,
  fatigue,
} from "./world.mjs";
const modes = systems.E_mechanika_przesluchan.modes.map((x) => x.mode);
const db = systems.B_intranet_policyjny;
const moduleIndex = (c) => slice.modules.indexOf(spec(c));
// Keep server and browser UTF-16 ranges identical even after editorial changes.
function visibleDocument(s, d) {
  const edit = (text) =>
    (s.config.useRealPoiNames ? [] : context.overrides).reduce(
      (v, [from, to]) => v.replaceAll(from, to),
      clean(text),
    );
  const raw_text = edit(d.raw_text);
  const hidden_evidence_anchors = d.hidden_evidence_anchors?.map((a) => {
    const start_offset = raw_text.indexOf(a.exact_span_text);
    check(start_offset >= 0);
    return {
      ...a,
      start_offset,
      end_offset: start_offset + a.exact_span_text.length,
    };
  });
  return { ...d, title: edit(d.title), raw_text, hidden_evidence_anchors };
}
const documents = (s, c) => [
  ...(spec(c).documents || [])
    .filter((d) => c.docs.includes(d.doc_id))
    .map((d) => visibleDocument(s, d)),
  ...c.history,
];
const doc = (s, c, id) =>
  check(
    documents(s, c).find((x) => x.doc_id === id),
    "Brak dokumentu w aktach",
  );
const unlock = (c, key) => {
  for (const d of spec(c).documents || [])
    if (
      d.unlock_condition?.split(" OR ").includes(key) &&
      !c.docs.includes(d.doc_id)
    )
      c.docs.push(d.doc_id);
};
const block = (s, c, id) =>
  check(
    s.board.evidenceBlocks.find((b) => b.caseId === c.id && b.id === id),
    "Wybierz klocek z tej sprawy",
  );
function clean(text) {
  return text
    .replace(/\s*\[KONIEC ROZMOWY[^\]]*\]/g, "")
    .replace(/w poniedziałek o (06:00|szóstej rano)/g, "w sobotę o 19:30")
    .replace(/do poniedziałku/g, "do soboty wieczorem")
    .replace(
      / \(potwierdza alibi[^)]*\)|Brak związku z żadną aktywną sprawą.| — brak związku ze sprawą|Zupełnie przypadkowy sąsiad z tej samej klatki co świadek — /gi,
      "",
    )
    .trim();
}
function query(s, b) {
  check(db.databases.includes(b.database));
  const q = norm(line(b.query));
  check(q.length >= 2);
  const entries = [
    ...slice.modules
      .flatMap((t) => t.intranet_records)
      .filter((x) => x.db === b.database),
    ...(db.sample_records[b.database] || []),
    ...context.supplement
      .filter((x) => x[0] === b.database)
      .map(([, name, details]) => ({ name, details })),
  ];
  const found = new Map();
  for (const x of entries) {
    const name = x.query_keys?.[0] || x.plate || x.name || x.company;
    const details = clean(
      x.details ||
        [
          x.nip,
          x.address,
          x.board,
          x.flags,
          x.vehicle,
          x.owner,
          x.oc_status,
          x.notes,
          x.bdo_number,
          x.last_kpo_date,
          x.declared_2025_waste_oil_liters != null
            ? "Olej / rozpuszczalniki (l) " +
              x.declared_2025_waste_oil_liters +
              " / " +
              x.declared_2025_solvents_liters
            : null,
        ]
          .filter(Boolean)
          .join(" · "),
    );
    if (!norm([name, ...(x.query_keys || []), details].join(" ")).includes(q))
      continue;
    const key = b.database === "ARCHIWUM_DYZURKI" ? details : name;
    if (!found.has(key))
      found.set(key, { name, status: x.status || x.oc_status || "", details });
  }
  if (b.database === "ARCHIWUM_DYZURKI")
    for (const r of s.reports)
      if (norm(r.text).includes(q))
        found.set(r.text, { name: r.date, details: r.text });
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, "pl"));
}
function cards(s) {
  return catalog.institutions.map((i) => {
    const extra =
      i === catalog.institutions[0]
        ? [
            ["PROK_STACJA_CCTV", "Zabezpieczenie monitoringu stacji paliw"],
            ["PROK_BANK", "Dane transakcji bankowej"],
          ].map(([action_id, label]) => ({
            action_id,
            label,
            visibility: "COVERT",
            duration_hours: [2, 4],
            requires_evidence_count: action_id === "PROK_STACJA_CCTV" ? 2 : 1,
            false_alarm_penalty: { prokuratura_rejonowa: -1 },
          }))
        : [];
    return {
      id: i.id,
      name: i.name,
      description: i.what_it_is + " " + i.when_to_use,
      warning: s.world.usedInstitutionWarnings.includes(i.id)
        ? null
        : i.first_use_warning_iwona,
      actions: [...i.actions, ...extra].map((a) => {
        const node =
          {
            INST_PROKURATURA: "prokuratura_rejonowa",
            INST_MEDYCYNA_SOR: "sor_i_medycyna",
            INST_KAS: "port_i_transport",
            INST_CBSP: "port_i_transport",
            INST_STRAZ_GRANICZNA: "port_i_transport",
            INST_WIOS_PIP_MOPS: "urzedy_i_samorzad",
            INST_CBA_UOKIK: "urzedy_i_samorzad",
            INST_PRASA: "redakcja_lokalna",
            INST_PATROLE: "zaufanie_dzielnic",
          }[i.id] || "zasoby_wydzialu";
        const n = s.world.cityNodes[node] || 0;
        const factor =
          n < 0 ? 1 + Math.min(1, 0.25 - 0.25 * n) : n > 0 ? 0.8 : 1;
        return {
          id: a.action_id,
          label: a.label,
          range: a.duration_hours.map((x) => Math.ceil(x * factor * 60) / 60),
          visibility: a.visibility,
          required: a.requires_evidence_count,
          penalty: a.false_alarm_penalty,
        };
      }),
    };
  });
}
function addAction(s, c, type, label, minutes, info = {}) {
  const a = {
    id: uuid(),
    actorId: info.code,
    type,
    caseId: c.id,
    label,
    startIso: s.clock.isoNow,
    endIso: iso(now(s) + Math.round(minutes * 60000)),
    ...info,
  };
  s.pendingActions.push(a);
  return a;
}
function request(s, c, b) {
  const i = check(cards(s).find((x) => x.id === b.institutionId));
  const a = check(i.actions.find((x) => x.id === b.actionId)),
    code = a.id;
  check(!i.warning || b.ack === true, "Przeczytaj ostrzeżenie Iwony");
  const evidence = [...new Set(b.blocks || [])].map((id) => block(s, c, id));
  check(evidence.length >= a.required, "Za mało materiałów");
  check(
    !s.pendingActions.some((x) => x.caseId === c.id && x.code === code),
    "Wniosek w toku",
  );
  if (code === "LAB_EDR_POJAZD")
    check(
      c.flags.PROK_ZAJECIE_POJAZDU_EDR,
      "Potrzebne postanowienie o zabezpieczeniu pojazdu",
    );
  if (code === "MED_RETROSPEKCJA")
    check(
      c.flags.protocol && c.flags.receipt,
      "Do opinii wymagane są protokół świadka i dokument sprzedaży",
    );
  if (i.warning) s.world.usedInstitutionWarnings.push(i.id);
  const target = line(b.target);
  const [low, high] = a.range;
  const minutes = Math.round(
    60 * (low + (high - low) * choose(s, [0, 0.25, 0.5, 0.75, 1])),
  );
  const submitted = new Set(
    evidence.map((x) => x.matchedAnchorId).filter(Boolean),
  );
  const compare = code === "PROK_STACJA_CCTV" && spec(c) === tutorial;
  const invalid =
    submitted.size < a.required ||
    (compare &&
      !spec(c).prosecutor_validation.slot3_valid_anchors.every((id) =>
        submitted.has(id),
      ));
  const innocent = context.people[moduleIndex(c)]
    ?.slice(1)
    .some((x) => norm(target) === norm(x));
  const refused = !!invalid || !!(a.visibility === "OVERT" && innocent);
  if (code === "PATROL_ZABEZPIECZ") c.flags.sirens = true;

  if (a.visibility === "OVERT" && refused) pressure(s, c, 2);
  if (a.visibility === "OVERT" && !refused) c.flags.visible = true;
  addAction(
    s,
    c,
    "institution",
    i.name + " • " + a.label,
    minutes +
      (code === "PROK_ZAJECIE_POJAZDU_EDR" && c.flags.relocated ? 1080 : 0),
    { code, refused, penalty: a.penalty, target },
  );
}
function field(s, c, p, b) {
  const dest = check(place(s, b.poiId)),
    actorId = b.delegate || p.id;
  const npc =
    b.delegate &&
    check(
      s.team.npcSupport.find((x) => x.id === actorId),
      "Brak wsparcia",
    );
  check(
    !s.pendingActions.some((a) => a.actorId === actorId) &&
      !s.interviews.some((i) => i.participants.includes(actorId)),
    "Najpierw zakończ bieżącą czynność",
  );
  const code = check(
    [
      "quiet",
      "sirens",
      "inspect",
      "camera",
      "observe",
      "rest",
      "owner",
      "micro",
    ].find((x) => x === b.code),
  );
  const slot = c.slots.find((x) => x.id === dest.poi_id);
  if (code === "owner")
    check(spec(c) === tutorial && slot?.key === "LOC_MAGAZYN");
  if (code === "micro") check(c.tier === "MICRO");
  check(!npc || !["owner", "micro", "sirens"].includes(code));
  const from =
    place(s, npc ? s.team[npc.id] : p.location) || place(s, "ANC_GDA_WRZ_HQ");
  const car =
    s.pendingActions.filter((x) => x.car).length < s.team.fieldVehiclesTotal &&
    !b.transit;
  const district = dest.district + " " + dest.poi_id;
  const modifiers = [s.world.weather, ...s.world.activeCityEvents];
  let minutes =
    Math.ceil(distance(from.coords, dest.coords) / (car ? 550 : 330)) +
    (car ? 5 : 15);
  if (modifiers.includes("STORM_BALTIC")) minutes += 15;
  if (
    modifiers.includes("DERBY_MATCH_DAY") &&
    /Nowy Port|Letnica|Brzeźno/.test(district)
  )
    minutes += 25;
  if (
    modifiers.includes("ESTAKADA_REPAIR") &&
    /Oksywie|Obłuże|BCT/.test(district)
  )
    minutes += 25;
  if (code === "sirens") c.flags.sirens = true;
  const duration =
    code === "rest"
      ? 480
      : code === "micro"
        ? spec(c).duration_min
        : minutes +
          (code === "observe"
            ? Math.max(1, Math.min(16, Number(b.hours) || 1)) * 60
            : 15);
  addAction(
    s,
    c,
    "field",
    dest.public_alias + " · " + (car ? "auto" : "komunikacja"),
    duration,
    {
      code,
      actorId,
      car,
      slot: slot?.key,
      poiId: dest.poi_id,
      npc: !!npc,
      duration,
    },
  );
}
function finish(s, a) {
  const c = s.cases.find((x) => x.id === a.caseId),
    code = a.code;
  if (c.closed) return;
  if (a.type === "institution") {
    if (a.refused) {
      mutate(s, a.penalty);
      report(s, a.label + " • brak podstaw do dalszych czynności. " + a.target);
      return;
    }
    c.flags[code] = true;
    if (code.startsWith("PROK_")) {
      c.flags.formal = true;
      if (c.warning !== 2) c.deadline = null;
    }
    if (code === "PRASA_SPROSTOWANIE" && c.warning === 2) c.deadline = null;
    if (code === "PROK_BANK") {
      unlock(c, "interview_kelner_or_bank_query");
      c.flags.receipt = true;
    }
    if (code === "MED_RETROSPEKCJA" && c.dirty.length) {
      report(
        s,
        "ZMS • materiał z przesłuchania nie pozwala na wydanie opinii.",
      );
      return;
    }
    unlock(c, "institution_action_completed:" + code);
    const loc = place(s, c.slots[0]?.id);
    let note = "";
    if (code === "PROK_BTS_BILING" && loc) {
      c.flags.cell_breathing =
        s.world.activeCityEvents.includes("DERBY_MATCH_DAY") &&
        /Letnica|Nowy Port/.test(loc.district);
      note =
        loc.bts_sector +
        (c.flags.cell_breathing
          ? " • przeciążenie sektora, niejednoznaczny zasięg"
          : "");
    }
    if (code === "MED_SEKCJA_TOKS" && s.world.weather === "FROST_WINTER")
      note = "Wychłodzenie zwiększa błąd oszacowania czasu zgonu.";
    if (code === "LAB_OGLEDZINY" && c.flags.weathered)
      note = "Ulewa zatarła ślady na zewnątrz.";
    report(
      s,
      a.label + " • " + a.target + " • " + (note || "Zakończono czynność."),
    );
    return;
  }
  const dest = place(s, a.poiId);
  s.district = dest.district;
  if (a.npc) {
    s.team[a.actorId] = a.poiId;
    const h = (s.team.work[a.actorId] =
      code === "rest" ? 0 : (s.team.work[a.actorId] || 0) + a.duration / 60);
    scale(s);
    if (fatigue(h) === "EXHAUSTED" && choose(s, [true, true, false]))
      return report(
        s,
        "Błąd sygnatury w meldunku wsparcia. Materiał wymaga ponownego zebrania.",
      );
    if (fatigue(h) === "TIRED" && choose(s, [true, false]))
      return report(
        s,
        "Wsparcie • brak szczegółowego czasu obserwacji w notatce.",
      );
  } else s.team.players.find((x) => x.id === a.actorId).location = a.poiId;
  if (a.slot === "LOC_MAGAZYN" && code === "quiet" && !c.flags.sirens)
    unlock(c, "visit_LOC_MAGAZYN_without_sirens");
  if (code === "owner") {
    unlock(c, "ask_marek_bin");
    report(s, context.reports[1]);
  }
  if (code === "micro") {
    mutate(s, spec(c).node_impact);
    report(s, spec(c).twist.split("Testuje")[0]);
    closeCase(s, c);
  }
  if (code === "inspect" && a.slot === "LOC_LAKIERNIA") {
    if (c.flags.lost) {
      c.flags.learned = true;
      report(s, context.reports[0]);
      return;
    }
    if (
      s.pendingActions.some(
        (x) =>
          x.caseId === c.id &&
          x.code === "delay" &&
          Date.parse(x.endIso) > now(s),
      ) ||
      (!c.flags.access && !c.flags.PROK_PRZESZUKANIE)
    )
      return report(s, "Brak zgody na wejście na posesję.");
    c.flags.secured_bumper_rumia = true;
    unlock(c, "secured_bumper_rumia");
  }
  if (code === "camera") {
    if (
      (s.world.districtTrust[dest.district] ||
        s.world.cityNodes.zaufanie_dzielnic) < 0 &&
      !c.flags.PROK_PRZESZUKANIE
    )
      return report(s, "Administrator odmówił dobrowolnego wydania nagrań.");
    const cameras = c.slots.find((x) => x.id === dest.poi_id)?.cameras || [
      dest.poi_id,
    ];
    const records = cameras
      .map((id) => place(s, id))
      .filter((x) => x.cctv.has_camera)
      .map(
        (x) =>
          x.public_alias +
          " • DVR " +
          iso(now(s) + x.cctv.clock_drift_sec * 1000) +
          " • " +
          (now(s) - Date.parse(c.start) > x.cctv.retention_days * 24 * hour
            ? "nadpisany"
            : "retencja " + x.cctv.retention_days + " dni"),
      );
    report(s, records.join("\n") || "Brak kamer w zasięgu.");
  }
  report(s, a.label + " • czynność zakończona.");
}
function ready(s, p, b) {
  p.afk = b.afk === true;
  p.ready = !p.afk && b.ready !== false;
  p.wait = Number.isInteger(b.minutes)
    ? Math.min(10080, Math.max(1, b.minutes))
    : null;
  const team = active(s).filter((x) => !x.afk);
  if (!team.length || !team.every((x) => x.ready)) return;
  const until = Math.min(
    ...team.filter((x) => x.wait).map((x) => now(s) + x.wait * 60000),
    ...s.pendingActions.map((x) => Date.parse(x.endIso)),
    ...s.cases
      .filter(
        (c) =>
          c.tier === "MAIN" && !c.closed && !c.flags.press0 && !c.flags.formal,
      )
      .map((c) => Date.parse(c.start) + 120 * hour),
  );
  check(Number.isFinite(until) && until >= now(s), "Wybierz czas oczekiwania");
  advance(s, until);
}
export function reconsider(s) {
  const team = active(s).filter((x) => !x.afk);
  if (team.length && team.every((x) => x.ready)) {
    const p = team[0];
    if (!team.some((x) => x.wait) && !s.pendingActions.length) {
      p.ready = false;
      return;
    }
    ready(s, p, { minutes: p.wait });
  }
}
function advance(s, until) {
  const before = now(s);
  s.clock.isoNow = iso(until);
  s.clock.dayIndex =
    (Date.parse(s.clock.isoNow.slice(0, 10)) -
      Date.parse(s.cases[0].start.slice(0, 10))) /
    (24 * hour);
  advanceWorld(s);
  for (const a of s.pendingActions.filter((x) => Date.parse(x.endIso) <= until))
    finish(s, a);
  s.pendingActions = s.pendingActions.filter(
    (x) => Date.parse(x.endIso) > until,
  );
  for (const x of s.team.players) {
    x.ready = false;
    x.wait = null;
  }
  s.auditLog.push({ from: iso(before), to: s.clock.isoNow });
}
function npc(c, index) {
  return check(spec(c).interviews?.[index]);
}
function choices(n) {
  return (
    n.options?.map((x) => x.label) ||
    (n.clean_question
      ? [n.clean_question.good_question, n.contamination_trap.bad_question]
      : [])
  );
}
function opening(n, i, c) {
  return clean(
    (i.mode === modes[1] && n.opening_art_233) ||
      n.opening_rozpytanie ||
      (c.flags.sirens ? n.if_patrol_sirens_sent : n.if_quiet_approach),
  );
}
function finishTalk(s, c, i, n) {
  const title =
    (i.mode === modes[0]
      ? "Notatka • art. 174 KPK"
      : "Protokół • art. 233 KK") +
    " • " +
    n.name;
  const text = i.lines.join("\n\n");
  if (i.note) c.history.push(i.note);
  c.history.push({
    doc_id: i.id,
    title,
    raw_text: text,
    template: "notatka_urzedowa",
    mode: i.mode,
    index: i.index,
  });
  s.interviews = s.interviews.filter((x) => x.id !== i.id);
  if (n.clean_question) {
    unlock(c, "interview_kelner_or_bank_query");
    c.flags.receipt = true;
    if (i.mode === modes[1] && i.asked) c.flags.protocol = true;
  }
  report(s, title);
}
function talk(s, c, p, path, b) {
  check(!s.pendingActions.some((a) => a.actorId === p.id), "Zespół w drodze");
  const [, id, op] = path.split("/");
  if (id === "start") {
    check(
      !s.interviews.some((x) => x.participants.includes(p.id)),
      "Trwa inna rozmowa",
    );
    check(Number.isInteger(b.index));
    const n = npc(c, b.index);
    check(!c.silenced.includes(b.index), "Odmowa składania wyjaśnień");
    let i = s.interviews.find((x) => x.caseId === c.id && x.index === b.index);
    if (i) {
      check(i.participants.length < 2, "Sala zajęta");
      i.participants.push(p.id);
      return;
    }
    i = {
      caseId: c.id,
      index: b.index,
      id: uuid(),
      mode: modes[0],
      participants: [p.id],
      lines: [],
      presentedAnchorIds: [],
      trust: 1,
    };
    i.lines.push(opening(n, i, c));
    s.interviews.push(i);
    if (spec(c) === road && b.index === 0 && !c.flags.formal) pressure(s, c, 1);
    return;
  }
  const i = check(
    s.interviews.find(
      (x) => x.caseId === c.id && x.id === id && x.participants.includes(p.id),
    ),
    "Rozmowa zakończona lub brak dostępu",
  );
  const n = npc(c, i.index);
  if (op === "close") {
    finishTalk(s, c, i, n);
    return;
  }
  if (op === "switch-mode") {
    check(i.mode === modes[0]);
    i.mode = modes[1];
    i.trust--;
    i.note = {
      doc_id: uuid(),
      title: "Notatka • " + n.name,
      mode: modes[0],
      raw_text: i.lines.join("\n\n"),
      index: i.index,
    };
    i.lines = ["Pouczenie • art. 233 § 1 KK", opening(n, i, c)];
    i.asked = false;
    return;
  }
  if (op === "ask") {
    check(!i.asked && Number.isInteger(b.option));
    i.lines.push(check(choices(n)[b.option]));
    i.asked = true;
    if (n.clean_question) {
      if (b.option === 1 && !c.dirty.includes(i.index)) {
        c.dirty.push(i.index);
        i.contaminatedTopics = ["CONTAMINATED"];
      }
      i.lines.push(context.answers[b.option]);
    } else {
      const result = n.options[b.option].result;
      if (b.option === 0) {
        i.lines.push(result.split(" (+")[0]);
        c.flags.refusal = true;
        addAction(
          s,
          c,
          "institution",
          "Oczekiwanie na dostęp do posesji",
          360,
          { code: "delay", target: n.name },
        );
        finishTalk(s, c, i, n);
      } else if (
        s.world.cityNodes.polswiatek_informatorzy < 0 ||
        c.flags.refusal
      ) {
        i.lines.push("Mówiłem już. Przynieście papier.");
      } else {
        c.flags.access = true;
        mutate(s, { polswiatek_informatorzy: 1 });
        i.lines.push(clean(result));
      }
    }
    return;
  }
  check(op === "present");
  const ids = b.blockId
    ? [block(s, c, b.blockId).matchedAnchorId]
    : (doc(s, c, b.docId).hidden_evidence_anchors || []).map(
        (x) => x.anchor_id,
      );
  const reaction = n.card_reactions?.find((x) =>
    ids.includes(x.required_anchor),
  );
  const type = reaction?.reaction_type || "PREMATURE_BLUFF_PENALTY";
  i.presentedAnchorIds.push(...ids);
  const answer = clean(reaction?.text || "Nie mam nic więcej do powiedzenia.");
  i.lines.push(
    s.config.useRealPoiNames
      ? answer
      : context.overrides.reduce((v, [a, b]) => v.replaceAll(a, b), answer),
  );
  if (type === "CRACK_PARTIAL_TRUTH") {
    i.trust++;
    c.flags.admission = true;
    if (n.options) c.flags.access = true;
  }
  if (type === "SHIFT_BLAME" || type === "DEFENSIVE_PIVOT") i.trust--;
  if (type === "RIGHT_TO_SILENCE_ART_175") c.silenced.push(i.index);
  if (["RIGHT_TO_SILENCE_ART_175", "PREMATURE_BLUFF_PENALTY"].includes(type)) {
    i.trust = -2;
    finishTalk(s, c, i, n);
  }
  return { reaction: type };
}
function submit(s, c, b) {
  const t = spec(c),
    v = check(
      t.prosecutor_validation,
      "Ten wątek jest dostępny w puli dyżurki bez pakietu procesowego.",
    );
  const [name, charge] = [
    line(b.slot1_person_and_charge?.person),
    line(b.slot1_person_and_charge?.charge),
  ];
  const slots = [
    b.slot2_act_or_presence_block_id,
    b.slot3_alibi_rebuttal_block_id,
    b.slot4_motive_or_link_block_id,
  ];
  const [a, d, bonus] = slots.map((id, j) =>
    j === 2 && !id ? null : block(s, c, id),
  );
  const index = moduleIndex(c);
  const correct =
    norm(name) === norm(context.people[index][0]) &&
    v.required_culprit === t.server_truth.culprit;
  const relevant = context.charges[index].some((x) =>
    norm(charge).includes(norm(x)),
  );
  const valid = (x, list) =>
    list?.includes(x.matchedAnchorId) &&
    !c.dirty.includes(doc(s, c, x.docId).index);
  const hard =
    valid(a, v.slot2_valid_anchors) && valid(d, v.slot3_valid_anchors);
  const ready = hard && relevant && !c.dirty.length;
  const strong = correct && ready && !c.flags.lost;
  const collapse =
    !correct ||
    c.flags.lost ||
    (!strong && b.force === true && c.result?.grade === "WEAK_CASE_PUSHBACK");
  const grade = collapse
    ? "WRONG_CULPRIT_OR_COLLAPSE"
    : strong
      ? "STRONG_INDICTMENT"
      : "WEAK_CASE_PUSHBACK";
  const outcome = v.outcomes?.[c.flags.lost ? "COLLAPSE_BUMPER_LOST" : grade];
  const plus = bonus && valid(bonus, v.slot4_bonus_anchors);
  const why = collapse
    ? outcome?.zalewska_line ||
      "Wniosek upadł. Materiał nie uzasadnia oskarżenia wskazanej osoby."
    : strong
      ? v.zalewska_success ||
        (c.flags.MED_RETROSPEKCJA && plus
          ? outcome.zalewska_line
          : "Zatwierdzam zarzuty. Materiał pozwala obalić linię obrony.")
      : !relevant
        ? "Doprecyzuj czyn i jego kwalifikację."
        : c.dirty.length
          ? "Pytanie sugerujące podważa zeznanie. Wniosek do poprawy."
          : !valid(a, v.slot2_valid_anchors)
            ? "Brakuje samodzielnego, procesowego dowodu obecności lub czynu."
            : "Przedłożony materiał nie obala alibi.";
  c.result = { grade, message: why, balances: [] };
  if (!strong && !collapse) {
    if (!c.flags.returned)
      mutate(s, outcome?.node_mutations || { prokuratura_rejonowa: -1 });
    c.flags.returned = true;
    return;
  }
  mutate(
    s,
    outcome?.node_mutations ||
      (strong
        ? { prokuratura_rejonowa: 1 }
        : {
            prokuratura_rejonowa: -2,
            zaufanie_dzielnic: -2,
            redakcja_lokalna: -1,
          }),
  );
  const full =
    strong && c.flags.MED_RETROSPEKCJA && plus && outcome.five_balances;
  c.result.balances = [
    ["Fakty", full?.fakty || (strong ? [a.quote, d.quote].join(" • ") : why)],
    [
      "Odpowiedzialność",
      full?.odpowiedzialnosc ||
        (strong
          ? name + " • " + charge
          : "Brak podstaw do podtrzymania zarzutów."),
    ],
    [
      "Bezpieczeństwo",
      strong
        ? plus
          ? "Wniosek aresztowy wzmocniony dodatkowym dowodem."
          : "Zabezpieczono materiał procesowy."
        : "Ryzyko dalszych zdarzeń pozostaje.",
    ],
    [
      "Szkody",
      c.flags.leaked_to_press_before_seizure
        ? "Przedwczesna publikacja naruszyła prywatność."
        : c.flags.sirens
          ? "Jawna interwencja ograniczyła współpracę świadków."
          : strong
            ? "Bez dodatkowych szkód."
            : c.flags.lost
              ? "Bezpowrotna utrata materiału."
              : "Koszt bezpodstawnego oskarżenia.",
    ],
    [
      "Zobowiązania",
      c.flags.family
        ? "Przekazano wiadomość rodzinie."
        : "Powiadomić zainteresowanych o decyzji.",
    ],
  ];
  news(
    s,
    outcome?.po_drodze_headline ||
      "Prokuratura zakończyła ocenę akt • " + t.title,
    strong
      ? "Biuro prasowe potwierdza skierowanie wniosku."
      : "Rodzina oczekuje wyjaśnień po decyzji prokuratury.",
  );
  closeCase(s, c);
}
export function command(s, p, path, b) {
  if (path === "notes") {
    check(typeof b.text === "string" && b.text.length <= 8000);
    p.notes = b.text;
    return;
  }
  if (path === "ready") return ready(s, p, b);
  if (path === "intranet/query") return query(s, b);
  if (path === "dispatch") {
    check(
      !s.cases.some((x) => x.tier === "TUTORIAL" && !x.closed),
      "Dokończ dyżur szkoleniowy",
    );
    check(["MAIN", "SIDE", "MICRO", "SLICE"].includes(b.tier));
    if (b.tier === "SLICE")
      check(now(s) <= Date.parse(road.start_iso), "Termin zgłoszenia minął");
    if (b.tier === "SLICE" && now(s) < Date.parse(road.start_iso)) {
      check(
        s.cases.every((c) => c.closed) && !s.pendingActions.length,
        "Zakończ poprzednią służbę",
      );
      advance(s, Date.parse(road.start_iso));
    }
    dispatch(s, b.tier);
    return;
  }
  const c = check(
    s.cases.find((x) => x.id === b.caseId && !x.closed),
    "Sprawa niedostępna",
  );
  if (path === "board/evidence-blocks") {
    const { docId, startOffset: l, endOffset: r, quote } = b,
      d = doc(s, c, docId);
    check(
      Number.isInteger(l) &&
        Number.isInteger(r) &&
        l >= 0 &&
        r > l &&
        r <= d.raw_text.length &&
        d.raw_text.slice(l, r) === quote &&
        quote.trim(),
    );
    const anchor = d.hidden_evidence_anchors?.find(
      (x) =>
        Math.min(x.end_offset, r) - Math.max(x.start_offset, l) >=
        0.6 * (x.end_offset - x.start_offset),
    );
    s.board.evidenceBlocks.push({
      caseId: c.id,
      id: uuid(),
      author: p.id,
      docId,
      startOffset: l,
      endOffset: r,
      quote,
      playerLabel: line(b.playerLabel),
      matchedAnchorId: anchor?.anchor_id || null,
    });
    return;
  }
  if (path === "board/pin") {
    check(b.docId ? typeof b.docId === "string" : Number.isInteger(b.index));
    const title = b.docId ? doc(s, c, b.docId).title : npc(c, b.index).name;
    s.board.pinnedItems.push({
      caseId: c.id,
      id: uuid(),
      title,
      docId: b.docId || null,
    });
    return;
  }
  if (path === "board/links") {
    const items = [...s.board.pinnedItems, ...s.board.evidenceBlocks];
    check(
      b.from !== b.to &&
        [b.from, b.to].every((id) => items.some((x) => x.id === id)),
    );
    s.board.links.push({
      id: uuid(),
      from: b.from,
      to: b.to,
      label: line(b.label),
    });
    return;
  }
  if (path === "institutions/request") return request(s, c, b);
  if (path === "field") return field(s, c, p, b);
  if (path.startsWith("interviews/")) return talk(s, c, p, path, b);
  if (path === "cases/" + c.id + "/submit-indictment") {
    check(
      !s.interviews.some((i) => i.caseId === c.id),
      "Zamknij rozmowę i dołącz zapis do akt",
    );
    return submit(s, c, b);
  }
  if (path === "statement") {
    if (b.family) c.flags.family = true;
    else {
      if (!c.flags.PROK_ZAJECIE_POJAZDU_EDR)
        c.flags.leaked_to_press_before_seizure = true;
      news(
        s,
        "Policja potwierdza czynności • " + spec(c).title,
        "Redakcja czeka na odpowiedź rzecznika.",
      );
      pressure(s, c, 2);
    }
    return;
  }
  check(false);
}
export function view(s, p) {
  const { world: w, team: t, board } = s;
  return {
    revision: s.revision,
    campaignId: s.campaignId,
    playerId: p.id,
    notes: p.notes || "",
    clock: s.clock,
    weather: weather.find((x) => x.state === w.weather).label,
    events: w.activeCityEvents,
    cityNodes: w.cityNodes,
    districtTrust: w.districtTrust,
    newsFeed: w.newsFeed,
    reports: s.reports,
    team: {
      players: active(s).map(({ id, name, ready, afk, location }) => ({
        id,
        name,
        ready,
        afk,
        location,
      })),
      fieldVehiclesTotal: t.fieldVehiclesTotal,
      npcSupport: t.npcSupport,
      pressure: t.naczelnikPressureLevel,
    },
    pendingActions: s.pendingActions.map(
      ({ id, label, startIso, endIso, actorId }) => ({
        id,
        label,
        startIso,
        endIso,
        actorId,
      }),
    ),
    cases: s.cases.map((c) => ({
      id: c.id,
      title: spec(c).title,
      tier: c.tier,
      closed: c.closed,
      variantAvailable: c.closed && !!c.selectedSeedId,
      result: c.result,
      intro: c.intro,
      locations: c.slots.map((x) => poi(s, place(s, x.id))),
      documents: documents(s, c).map(
        ({ doc_id, title, template, raw_text }) => ({
          id: doc_id,
          title,
          template,
          text: raw_text,
        }),
      ),
      people: (spec(c).interviews || []).map((x, index) => ({
        index,
        name: x.name,
        closed: c.silenced.includes(index),
      })),
    })),
    interview: s.interviews
      .filter((x) => x.participants.includes(p.id))
      .map((i) => ({
        id: i.id,
        caseId: i.caseId,
        mode: i.mode,
        lines: i.lines,
        participants: i.participants,
        options: i.asked
          ? []
          : choices(
              npc(
                s.cases.find((x) => x.id === i.caseId),
                i.index,
              ),
            ),
      }))[0],
    board: {
      links: board.links,
      pinnedItems: board.pinnedItems,
      evidenceBlocks: board.evidenceBlocks.map(
        ({
          id,
          caseId,
          author,
          docId,
          startOffset,
          endOffset,
          quote,
          playerLabel,
        }) => ({
          id,
          caseId,
          author,
          docId,
          startOffset,
          endOffset,
          quote,
          playerLabel,
        }),
      ),
    },
    databases: db.databases,
    institutions: cards(s),
  };
}

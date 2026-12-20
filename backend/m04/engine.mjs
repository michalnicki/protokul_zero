import { operate, decorateDuty, HQ } from "./duty.mjs";
import { calendar, splitRecord } from "./records.mjs";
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
  available,
  unlock,
  knownSlot,
  publicPlace,
  modifiers,
  sites,
  publicProfiles,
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
import { actionSocial, emitSocial } from "./social_events.mjs";
const modes = systems.E_mechanika_przesluchan.modes.map((x) => x.mode);
const db = systems.B_intranet_policyjny;
export function documents(s, c) {
  const t = spec(c),
    dates = calendar(t, c);
  const edit = (text) =>
    dates(
      (s.config.useRealPoiNames ? [] : context.overrides).reduce(
        (v, [from, to]) => v.replaceAll(from, to),
        text,
      ),
    );
  return [
    ...(t.documents || [])
      .filter((d) => c.docs.includes(d.doc_id))
      .flatMap((d) => splitRecord(d, edit)),
    ...c.history,
  ];
}
const doc = (s, c, id) =>
  check(
    documents(s, c).find((x) => x.doc_id === id),
    "Brak dokumentu w aktach",
  );
const block = (s, c, id) =>
  check(
    s.board.evidenceBlocks.find((b) => b.caseId === c.id && b.id === id),
    "Wybierz klocek z tej sprawy",
  );
function clean(text) {
  return text
    .replace(/\s*\[KONIEC ROZMOWY[^\]]*\]/g, "")
    .replace(
      / \(potwierdza alibi[^)]*\)|Brak związku z żadną aktywną sprawą.| — brak związku ze sprawą|Zupełnie przypadkowy sąsiad z tej samej klatki co świadek — /gi,
      "",
    )
    .trim();
}
function query(s, c, b) {
  check(db.databases.includes(b.database));
  const q = norm(line(b.query));
  check(q.length >= 2);
  const t = spec(c);
  const keys = [
    ...(t.interviews || []),
    ...(t.slot_requirements || []),
    ...(t.documents || []),
  ]
    .flatMap((x) => x.unlock_condition?.split(" OR ") || [])
    .filter((x) => x.startsWith("intranet_queried:"));
  for (const key of keys)
    if (norm(key.slice(key.indexOf(":") + 1)) === q) unlock(c, key);
  const hidden = (t.interviews || [])
    .filter((n) => !available(c, n))
    .map((n) => norm(n.name));
  const entries = [
    ...(t.intranet_records || []).filter((x) => x.db === b.database),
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
    if (hidden.some((h) => h && norm([name, details].join(" ")).includes(h)))
      continue;
    if (!norm([name, ...(x.query_keys || []), details].join(" ")).includes(q))
      continue;
    const key = b.database === "ARCHIWUM_DYZURKI" ? details : name;
    if (!found.has(key))
      found.set(key, {
        name,
        status: x.status || x.oc_status || "",
        details: calendar(t, c)(details),
      });
  }
  if (b.database === "ARCHIWUM_DYZURKI")
    for (const r of s.reports)
      if (norm(r.text).includes(q))
        found.set(r.text, { name: r.date, details: r.text });
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, "pl"));
}
function cards(s, c, p) {
  const t = spec(c);
  const custom = [...(t.custom_institution_actions || [])];
  if (
    t === road ||
    t.documents?.some((d) =>
      d.unlock_condition
        ?.split(" OR ")
        .includes("institution_action_completed:PROK_BANK"),
    )
  )
    custom.push({
      institution_id: "INST_PROKURATURA",
      action_id: "PROK_BANK",
      label: "Dane transakcji bankowej",
      visibility: "COVERT",
      duration_hours: [2, 4],
      requires_evidence_count: 1,
      false_alarm_penalty: { prokuratura_rejonowa: -1 },
    });
  return catalog.institutions.map((i) => {
    const extra = custom.filter((a) => a.institution_id === i.id);
    const site = sites[i.id];
    const present =
      (p.location === site ||
        (s.duty &&
          p.location === HQ &&
          p.room === "KANCELARIA" &&
          site === sites.INST_PROKURATURA)) &&
      !s.pendingActions.some((x) => x.actorId === p.id);
    return {
      id: i.id,
      site,
      present,
      name: i.name,
      description: i.what_it_is + " " + i.when_to_use,
      warning: s.world.usedInstitutionWarnings.includes(i.id)
        ? null
        : i.first_use_warning_iwona,
      actions: !present
        ? []
        : [...i.actions, ...extra].map((a) => {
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
              range: a.duration_hours.map(
                (x) =>
                  Math.ceil(
                    x *
                      factor *
                      (modifiers(p).institution_time_mult?.[i.id] ?? 1) *
                      60,
                  ) / 60,
              ),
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
function request(s, c, p, b) {
  const i = check(cards(s, c, p).find((x) => x.id === b.institutionId));
  check(i.present, "Najpierw dotrzyj do placówki.");
  const a = check(i.actions.find((x) => x.id === b.actionId)),
    code = a.id;
  check(!i.warning || b.ack === true, "Przeczytaj ostrzeżenie Iwony");
  const evidence = [...new Set(b.blocks || [])].map((id) => block(s, c, id));
  check(evidence.length >= a.required, "Za mało materiałów");
  check(
    !s.pendingActions.some((x) => x.caseId === c.id && x.code === code),
    "Wniosek w toku",
  );
  if (code === "LAB_EDR_POJAZD" && spec(c) === road)
    check(
      c.flags.PROK_ZAJECIE_POJAZDU_EDR,
      "Potrzebne postanowienie o zabezpieczeniu pojazdu",
    );
  if (code === "MED_RETROSPEKCJA")
    check(
      c.flags.protocolId &&
        !c.excludedDocs.includes(c.flags.protocolId) &&
        c.flags.receipt,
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
  const custom = spec(c).custom_institution_actions?.find(
    (x) => x.institution_id === i.id && x.action_id === code,
  );
  const refused =
    submitted.size < a.required ||
    evidence.some((x) => c.excludedDocs.includes(x.docId)) ||
    !!custom?.required_anchors_all?.some((id) => !submitted.has(id));
  if (code === "PATROL_ZABEZPIECZ") c.flags.sirens = true;

  if (a.visibility === "OVERT" && refused) pressure(s, c, 2, p);
  if (a.visibility === "OVERT" && !refused) c.flags.visible = true;
  addAction(
    s,
    c,
    "institution",
    i.name + " • " + a.label,
    minutes +
      (code === "PROK_ZAJECIE_POJAZDU_EDR" && c.flags.relocated ? 1080 : 0),
    {
      code,
      refused,
      penalty: a.penalty,
      target,
      protocolId: code === "MED_RETROSPEKCJA" ? c.flags.protocolId : null,
      grant: custom?.unlocks_doc,
    },
  );
}
function field(s, c, p, b) {
  check(publicPlace(s, b.poiId));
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
      ...(s.duty ? ["travel"] : []),
      "quiet",
      "sirens",
      "inspect",
      "camera",
      "observe",
      "rest",
      "owner",
    ].find((x) => x === b.code),
  );
  const slot = c.slots.find((x) => x.id === dest.poi_id);
  if (slot && !s.duty) check(knownSlot(c, slot));
  if (code === "owner")
    check(spec(c) === tutorial && slot?.key === "LOC_MAGAZYN");

  check(
    !npc ||
      !(s.duty ? ["owner", "micro"] : ["owner", "micro", "sirens"]).includes(
        code,
      ),
  );
  const from =
    place(s, npc ? s.team[npc.id] : p.location) || place(s, "ANC_GDA_WRZ_HQ");
  const car =
    s.pendingActions.filter((x) => x.car).length < s.team.fieldVehiclesTotal &&
    !b.transit;
  const district = dest.district + " " + dest.poi_id;
  const traffic = [s.world.weather, ...s.world.activeCityEvents];
  let minutes =
    Math.ceil(distance(from.coords, dest.coords) / (car ? 550 : 330)) +
    (car ? 5 : 15);
  const base = minutes,
    mod = npc ? (s.duty ? modifiers({ profileId: npc.id }) : {}) : modifiers(p);
  if (traffic.includes("STORM_BALTIC")) minutes += 15;
  if (
    traffic.includes("DERBY_MATCH_DAY") &&
    /Nowy Port|Letnica|Brzeźno/.test(district)
  )
    minutes += 25;
  if (
    traffic.includes("ESTAKADA_REPAIR") &&
    /Oksywie|Obłuże|BCT/.test(district)
  )
    minutes += 25;
  minutes = Math.ceil(
    base * (mod.travel_time_mult ?? 1) +
      (minutes - base) * (mod.traffic_penalty_mult ?? 1),
  );
  if (s.duty && dest === from) minutes = 0;
  if (code === "sirens") c.flags.sirens = true;
  const duration =
    code === "rest"
      ? 480
      : minutes +
        (code === "travel"
          ? minutes
            ? 0
            : 1
          : code === "observe"
            ? Math.max(1, Math.min(16, Number(b.hours) || 1)) * 60
            : Math.ceil(15 * (mod.field_action_time_mult?.[code] ?? 1)));
  addAction(
    s,
    c,
    "field",
    poi(s, dest).name + " · " + (car ? "auto" : "komunikacja"),
    duration,
    {
      code,
      actorId,
      car,
      slot: slot && knownSlot(c, slot) ? slot.key : undefined,
      poiId: dest.poi_id,
      npc: !!npc,
      dvr: mod.dvr_voluntary_threshold_bonus || 0,
      duration,
    },
  );
}
function finish(s, a) {
  const c = s.cases.find((x) => x.id === a.caseId),
    code = a.code;
  if (c.closed) return;
  if (a.type === "summons") {
    (c.summoned ??= []).push(a.index);
    report(s, a.label + " • w komendzie");
    return;
  }
  if (a.type === "micro") {
    const chosen = check(spec(c).choices.find((x) => x.id === a.choiceId));
    mutate(s, chosen.node_impact);
    c.resolution = chosen.outcome;
    actionSocial(s, c, a.choiceId);
    report(s, chosen.outcome);
    closeCase(s, c);
    return;
  }
  if (a.type === "institution") {
    if (a.refused) {
      mutate(s, a.penalty);
      report(s, a.label + " • brak podstaw do dalszych czynności. " + a.target);
      return;
    }
    if (a.protocolId && c.excludedDocs.includes(a.protocolId)) return;
    c.flags[code] = true;
    actionSocial(s, c, code);
    if (code.startsWith("PROK_")) {
      c.flags.formal = true;
      if (c.warning !== 2) c.deadline = null;
    }
    if (code === "PRASA_SPROSTOWANIE" && c.warning === 2) c.deadline = null;
    if (code === "PROK_BANK" && spec(c) === road) {
      unlock(c, "interview_kelner_or_bank_query");
      c.flags.receipt = true;
    }
    unlock(c, "institution_action_completed:" + code, a.grant ? [a.grant] : []);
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
    s.team[a.actorId] = s.duty ? HQ : a.poiId;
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
        s.world.cityNodes.zaufanie_dzielnic) +
        (a.dvr || 0) <
        0 &&
      !c.flags.PROK_PRZESZUKANIE
    )
      return report(s, "Administrator odmówił dobrowolnego wydania nagrań.");
    const cameras = c.slots.find((x) => x.id === dest.poi_id)?.cameras || [
      dest.poi_id,
    ];
    const records = cameras
      .filter((id) => publicPlace(s, id))
      .map((id) => place(s, id))
      .filter((x) => x.cctv.has_camera)
      .map(
        (x) =>
          (s.duty ? poi(s, x).name : x.public_alias) +
          " • DVR " +
          iso(now(s) + x.cctv.clock_drift_sec * 1000) +
          " • " +
          (now(s) - Date.parse(c.start) > x.cctv.retention_days * 24 * hour
            ? "nadpisany"
            : "retencja " + x.cctv.retention_days + " dni"),
      );
    report(s, records.join("\n") || "Brak kamer w zasięgu.");
  }
  if (a.slot) unlock(c, "field_action:" + a.slot + ":" + code);
  actionSocial(s, c, code, a.slot);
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
export function advance(s, until) {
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
  const n = spec(c).interviews?.[index];
  check(Number.isInteger(index) && available(c, n), "Osoba niedostępna");
  return n;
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
  const text = calendar(spec(c), c)(i.lines.join("\n\n"));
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
  unlock(c, "interview_done:" + n.npc_id);
  if (i.contaminatedTopics?.length) c.excludedDocs.push(i.id);
  if (n.clean_question) {
    unlock(c, "interview_kelner_or_bank_query");
    c.flags.receipt = true;
    if (i.mode === modes[1] && i.asked && !c.excludedDocs.includes(i.id))
      c.flags.protocolId = i.id;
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
    const mod = modifiers(p),
      district = place(s, p.location)?.district;
    const bonus = (n.npc_tags || []).reduce(
      (sum, k) => sum + (mod.interview_start_trust_bonus?.[k] || 0),
      0,
    );
    i = {
      caseId: c.id,
      index: b.index,
      id: uuid(),
      formal: !!s.duty && !!b.formal,
      mode: s.duty && b.formal ? modes[1] : modes[0],
      participants: [p.id],
      lines: [],
      presentedAnchorIds: [],
      speakers: ["person"],
      trust: 1 + bonus + (mod.district_trust_bonus?.[district] || 0),
    };
    i.lines.push(opening(n, i, c));
    s.interviews.push(i);

    return;
  }
  const i = check(
    s.interviews.find(
      (x) => x.caseId === c.id && x.id === id && x.participants.includes(p.id),
    ),
    "Rozmowa zakończona lub brak dostępu",
  );
  const n = npc(c, i.index);
  i.speakers ??= i.lines.map(() => "person");
  const stop = () => {
    if (i.trust <= -2) finishTalk(s, c, i, n);
  };
  if (op === "close") {
    finishTalk(s, c, i, n);
    return;
  }
  if (op === "switch-mode") {
    check(i.mode === modes[0]);
    i.mode = modes[1];
    i.trust -= modifiers(p).switch_mode_trust_penalty ?? 1;
    i.note = {
      doc_id: uuid(),
      title: "Notatka • " + n.name,
      mode: modes[0],
      raw_text: i.lines.join("\n\n"),
      index: i.index,
    };
    i.lines = ["Pouczenie • art. 233 § 1 KK", opening(n, i, c)];
    i.speakers = ["officer", "person"];
    if (i.contaminatedTopics?.length) c.excludedDocs.push(i.note.doc_id);
    delete i.contaminatedTopics;
    i.asked = false;
    stop();
    return;
  }
  if (op === "ask") {
    check(!i.asked && Number.isInteger(b.option));
    i.lines.push(check(choices(n)[b.option]));
    i.asked = true;
    i.speakers.push("officer", "person");
    if (n.clean_question) {
      if (b.option === 1) i.contaminatedTopics = ["CONTAMINATED"];
      i.lines.push(context.answers[b.option]);
    } else {
      const o = n.options[b.option];
      i.lines.push(clean(o.result.split(" (+")[0]));
      i.trust += o.trust_delta || 0;
      if (o.contaminates) i.contaminatedTopics = ["CONTAMINATED"];
      unlock(c, null, o.unlocks);
      if (spec(c) === road && b.option === 0) {
        c.flags.refusal = true;
        addAction(
          s,
          c,
          "institution",
          "Oczekiwanie na dostęp do posesji",
          360,
          { code: "delay", target: n.name },
        );
        return finishTalk(s, c, i, n);
      }
      if (spec(c) === road) {
        if (s.world.cityNodes.polswiatek_informatorzy < 0 || c.flags.refusal)
          i.lines[i.lines.length - 1] = "Mówiłem już. Przynieście papier.";
        else if (!c.flags.access) {
          c.flags.access = true;
          mutate(s, { polswiatek_informatorzy: 1 });
        }
      }
    }
    stop();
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
  const title = b.blockId
    ? block(s, c, b.blockId).quote
    : doc(s, c, b.docId).title;
  i.lines.push("Przedstawiam materiał • " + title);
  i.speakers.push("officer", "person");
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
  if (type === "PREMATURE_BLUFF_PENALTY") {
    if (modifiers(p).free_first_bluff_buffer && !i.bufferUsed) {
      i.bufferUsed = true;
      i.trust++;
    }
    i.trust--;
  }
  if (type === "RIGHT_TO_SILENCE_ART_175" || i.trust <= -2)
    finishTalk(s, c, i, n);
  return { reaction: type };
}
function submit(s, c, p, b) {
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
  const correct = v.valid_culprit_aliases.some(
    (x) => norm(x) && norm(name) === norm(x),
  );
  const relevant = v.charge_keywords.some((x) => {
    const term = norm(x);
    return /^\d+$/.test(term)
      ? charge.split(/\D+/).includes(term)
      : term && norm(charge).includes(term);
  });
  const valid = (x, list) =>
    list?.includes(x.matchedAnchorId) && !c.excludedDocs.includes(x.docId);
  const hard =
    valid(a, v.slot2_valid_anchors) && valid(d, v.slot3_valid_anchors);
  const ready = hard && relevant && a.id !== d.id;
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
          ? outcome?.zalewska_line || "Zatwierdzam zarzuty."
          : "Zatwierdzam zarzuty. Materiał pozwala obalić linię obrony.")
      : !relevant
        ? "Doprecyzuj czyn i jego kwalifikację."
        : [a, d].some((x) => c.excludedDocs.includes(x.docId))
          ? "Pytanie sugerujące podważa zeznanie. Wniosek do poprawy."
          : !valid(a, v.slot2_valid_anchors)
            ? "Brakuje samodzielnego, procesowego dowodu obecności lub czynu."
            : "Przedłożony materiał nie obala alibi.";
  c.result = { grade, message: why, balances: [] };
  if (!strong && !collapse) {
    if (!c.flags.returned) {
      const factor = modifiers(p).prosecutor_pushback_penalty_mult ?? 1;
      const penalty = outcome?.node_mutations || { prokuratura_rejonowa: -1 };
      mutate(
        s,
        Object.fromEntries(
          Object.entries(penalty).map(([k, v]) => [k, v < 0 ? v * factor : v]),
        ),
      );
    }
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
    strong && c.flags.MED_RETROSPEKCJA && plus && outcome?.five_balances;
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
  if (collapse && correct && !c.flags.lost) emitSocial(s, c, "on_close:weak");
  closeCase(s, c);
}
export function command(s, p, path, b) {
  return s.duty
    ? operate(s, p, path, b, classic, advance)
    : classic(s, p, path, b);
}
function classic(s, p, path, b) {
  if (path === "notes") {
    check(typeof b.text === "string" && b.text.length <= 8000);
    p.notes = b.text;
    return;
  }
  if (path === "ready") return ready(s, p, b);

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
    dispatch(s, b.tier, false, !!s.duty);
    return;
  }
  const c = check(
    s.cases.find(
      (x) =>
        (x.id === b.caseId ||
          (!b.caseId && path === "intranet/query" && s.cases.length === 1)) &&
        !x.closed,
    ),
    "Sprawa niedostępna",
  );
  if (path === "intranet/query") return query(s, c, b);
  if (path === "micro/choose") {
    const t = spec(c);
    check(
      c.tier === "MICRO" &&
        !c.committed &&
        t.choices.some((x) => x.id === b.choiceId),
    );
    check(
      !s.pendingActions.some((x) => x.actorId === p.id) &&
        !s.interviews.some((i) => i.participants.includes(p.id)),
    );
    c.committed = true;
    addAction(s, c, "micro", t.title, t.duration_min, {
      actorId: p.id,
      choiceId: b.choiceId,
    });
    return;
  }
  if (path === "board/move") {
    const item = check(
      [...s.board.pinnedItems, ...s.board.evidenceBlocks].find(
        (x) => x.caseId === c.id && x.id === b.id,
      ),
    );
    check([b.x, b.y].every((x) => Number.isFinite(x) && x >= 0 && x <= 1));
    item.x = b.x;
    item.y = b.y;
    return;
  }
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
        [b.from, b.to].every((id) =>
          items.some((x) => x.caseId === c.id && x.id === id),
        ),
    );
    s.board.links.push({
      caseId: c.id,
      id: uuid(),
      from: b.from,
      to: b.to,
      label: line(b.label),
    });
    return;
  }
  if (path === "institutions/request") return request(s, c, p, b);
  if (path === "field") return field(s, c, p, b);
  if (path.startsWith("interviews/")) return talk(s, c, p, path, b);
  if (path === "cases/" + c.id + "/submit-indictment") {
    check(
      !s.interviews.some((i) => i.caseId === c.id),
      "Zamknij rozmowę i dołącz zapis do akt",
    );
    check(
      (p.location === sites.INST_PROKURATURA ||
        (s.duty && p.location === HQ && p.room === "KANCELARIA")) &&
        !s.pendingActions.some((x) => x.actorId === p.id),
      "Najpierw dotrzyj do placówki.",
    );
    return submit(s, c, p, b);
  }
  if (path === "statement") {
    actionSocial(s, c, b.family ? "family" : "statement");
    if (b.family) c.flags.family = true;
    else {
      if (!c.flags.PROK_ZAJECIE_POJAZDU_EDR)
        c.flags.leaked_to_press_before_seizure = true;
      if (c.flags.leaked_to_press_before_seizure) emitSocial(s, c, "on_leak");
      news(
        s,
        "Policja potwierdza czynności • " + spec(c).title,
        "Redakcja czeka na odpowiedź rzecznika.",
      );
      pressure(s, c, 2, p);
    }
    return;
  }
  check(false);
}
export function view(s, p) {
  const data = snapshot(s, p);
  return s.duty ? decorateDuty(s, p, data) : data;
}
function snapshot(s, p) {
  const { world: w, team: t, board } = s;
  return {
    revision: s.revision,
    campaignId: s.campaignId,
    playerId: p.id,
    sandbox: !!s.config.sandbox,
    profileId: p.profileId,
    limits: s.team.limits,
    notes: p.notes || "",
    clock: s.clock,
    weather: weather.find((x) => x.state === w.weather).label,
    events: w.activeCityEvents,
    cityNodes: w.cityNodes,
    districtTrust: w.districtTrust,
    newsFeed: w.newsFeed,
    reports: s.reports,
    team: {
      players: active(s).map(
        ({ id, name, ready, afk, location, profileId }) => ({
          profile: publicProfiles.find((x) => x.id === profileId)?.title,
          id,
          name,
          ready,
          afk,
          location: publicPlace(s, location) ? location : null,
        }),
      ),
      fieldVehiclesTotal: t.fieldVehiclesTotal,
      npcSupport: t.npcSupport,
      pressure: t.naczelnikPressureLevel,
    },
    pendingActions: s.pendingActions.map(
      ({ id, label, startIso, endIso, actorId, caseId }) => ({
        caseId,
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
      intro: calendar(spec(c), c)(spec(c).iwona_intro),
      phase: c.phase,
      start: c.start,
      deadline: c.deadline ? iso(c.deadline) : null,
      institutions: cards(s, c, p),
      micro:
        c.tier === "MICRO"
          ? {
              brief: calendar(spec(c), c)(spec(c).brief_doc),
              minutes: spec(c).duration_min,
              choices:
                c.committed || c.closed
                  ? []
                  : spec(c).choices.map(({ id, label }) => ({ id, label })),
              resolution: c.resolution,
            }
          : undefined,
      locations: c.slots
        .filter((x) => knownSlot(c, x))
        .map((x) => poi(s, place(s, x.id))),
      documents: documents(s, c).map(
        ({ doc_id, title, template, raw_text }) => ({
          id: doc_id,
          title,
          template,
          text: raw_text,
        }),
      ),
      people: (spec(c).interviews || [])
        .map((x, index) => ({
          index,
          name: x.name,
          closed: c.silenced.includes(index),
        }))
        .filter((x) => available(c, spec(c).interviews[x.index])),
    })),
    interview: s.interviews
      .filter((x) => x.participants.includes(p.id))
      .map((i) => ({
        id: i.id,
        caseId: i.caseId,
        mode: i.mode,
        lines: i.lines.map(
          calendar(
            spec(s.cases.find((x) => x.id === i.caseId)),
            s.cases.find((x) => x.id === i.caseId),
          ),
        ),
        trust: i.trust,
        speakers: i.speakers,
        name: npc(
          s.cases.find((x) => x.id === i.caseId),
          i.index,
        ).name,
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
      links: board.links.map(({ caseId, id, from, to, label }) => ({
        caseId,
        id,
        from,
        to,
        label,
      })),
      pinnedItems: board.pinnedItems.map(
        ({ caseId, id, title, docId, x, y }) => ({
          caseId,
          id,
          title,
          docId,
          x,
          y,
        }),
      ),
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
          x,
          y,
        }) => ({
          id,
          caseId,
          author,
          docId,
          startOffset,
          endOffset,
          quote,
          playerLabel,
          x,
          y,
        }),
      ),
    },
    databases: db.databases,
    institutions: cards(s, s.cases[0], p),
  };
}

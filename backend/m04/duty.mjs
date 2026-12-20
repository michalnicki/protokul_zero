import { calendar, splitRecord } from "./records.mjs";
import {
  context,
  check,
  now,
  iso,
  hour,
  active,
  scale,
  spec,
  knownSlot,
  place,
  poi,
  report,
  dispatch,
  templates,
  weather,
  uuid,
  choose,
  available,
  distance,
} from "./world.mjs";
const minute = 60000;
export const HQ = "ANC_GDA_WRZ_HQ";
const rooms = ["BIURO", "DYZURKA", "SALA", "GARAZ", "KANCELARIA"];
const position = (p) =>
  p.location === HQ ? "KOMENDA:" + (p.room || "BIURO") : "FIELD:" + p.location;
const eligible = (s) => active(s).filter((x) => !x.afk);
export function signal(s, text) {
  s.bulletin = { id: uuid(), text };
}
function clearVote(s, text) {
  delete s.vote;
  signal(s, text);
}
export function participantsChanged(s) {
  if (
    s.vote &&
    eligible(s)
      .map((x) => x.id)
      .join() != s.vote.members.map((x) => x.id).join()
  )
    clearVote(s, "Zmiana składu • głosowanie anulowane");
}
// Preserve existing links and manual quotes when a previously combined document
// becomes several cards. Never invent a replacement for a cross-card quotation.
function moveHighlights(s) {
  for (const block of s.board.evidenceBlocks) {
    const c = s.cases.find((x) => x.id === block.caseId);
    const source =
      c && spec(c).documents?.find((x) => x.doc_id === block.docId);
    if (!source) continue;
    const date = calendar(spec(c), c);
    const edit = (text) =>
      date(
        (s.config.useRealPoiNames ? [] : context.overrides).reduce(
          (str, [a, b]) => str.replaceAll(a, b),
          text,
        ),
      );
    const cards = splitRecord(source, edit),
      quote = date(block.quote);
    const card =
      cards.find((x) =>
        x.hidden_evidence_anchors.some(
          (a) => a.anchor_id === block.matchedAnchorId,
        ),
      ) || cards.find((x) => x.raw_text.includes(quote));
    if (!card) continue;
    const start = card.raw_text.startsWith(quote, block.startOffset)
      ? block.startOffset
      : card.raw_text.indexOf(quote);
    if (start >= 0)
      Object.assign(block, {
        docId: card.doc_id,
        quote,
        startOffset: start,
        endOffset: start + quote.length,
      });
  }
}
export function initialize(s) {
  if (s.duty) return;
  moveHighlights(s);
  const start = now(s);
  s.duty = {
    weatherAt: start + 4 * hour,
    callAt: s.config.sandbox ? start + 6 * hour : null,
    turn: 0,
  };
  s.clock.isPausedForReading = false;
  s.world.weather = choose(s, weather.slice(0, 4)).state;
  s.world.activeCityEvents = choose(s, [
    [],
    [],
    [weather[4].state],
    [weather[5].state],
  ]);
  scale(s);
}
export function escalation(s, c) {
  const from = Date.parse(c.start),
    list = [];
  for (const e of spec(c).escalation_clock || []) {
    if (
      (e.seed_filter && e.seed_filter !== c.selectedSeedId) ||
      (e.condition_not_met && c.flags[e.condition_not_met]) ||
      (e.condition_met && !c.flags[e.condition_met])
    )
      continue;
    let h = e.hours_from_start ?? e.hours;
    if (e.seed_filter && h === 36 && s.world.weather === "STORM_BALTIC")
      h += 12;
    if (!c.events.includes(e.event_id || h)) list.push(from + h * hour);
  }
  if (c.tier === "MAIN" && !c.flags.formal && !c.flags.press0)
    list.push(from + 120 * hour);
  if (c.deadline) list.push(c.deadline);
  return Math.min(...list.filter((x) => x > now(s)));
}
export function critical(s) {
  const events = [];
  const add = (at, why) => {
    if (at > now(s)) events.push({ at, why });
  };
  for (const a of s.pendingActions)
    add(
      Date.parse(a.endIso),
      a.type === "summons"
        ? "Wezwana osoba stawiła się w komendzie"
        : a.npc
          ? "Funkcjonariusz wrócił z meldunkiem"
          : a.label,
    );
  add(s.duty?.callAt, "Pilne zgłoszenie 112");
  for (const c of s.cases.filter((x) => !x.closed)) {
    const next = escalation(s, c);
    if (Number.isFinite(next)) {
      add(next - hour, "Godzina do eskalacji sprawy");
      add(next, "Eskalacja sprawy");
    }
    for (const slot of c.slots.filter((x) => knownSlot(c, x))) {
      const camera = place(s, slot.id)?.cctv;
      if (
        camera?.has_camera &&
        !c.recordings?.[slot.id] &&
        !c.flags.PROK_PRZESZUKANIE &&
        !c.triggers?.includes("field_action:" + slot.key + ":camera")
      )
        add(
          Date.parse(c.start) + camera.retention_days * 24 * hour - hour,
          "Godzina do nadpisania archiwum DVR",
        );
    }
  }
  return events.sort((a, b) => a.at - b.at)[0];
}
function cycle(s) {
  const d = s.duty;
  if (now(s) >= d.weatherAt) {
    d.weatherAt = now(s) + 6 * hour;
    const before = s.world.weather;
    s.world.weather = choose(
      s,
      weather.slice(0, 4).filter((x) => x.state !== before),
    ).state;
    s.world.activeCityEvents = choose(s, [
      [],
      [],
      [weather[4].state],
      [weather[5].state],
    ]);
    signal(
      s,
      "Komunikat miejski • " +
        weather.find((x) => x.state === s.world.weather).label,
    );
  }
  if (d.callAt && now(s) >= d.callAt) {
    const tiers = ["MICRO", "SIDE", "MAIN"];
    const tier = tiers[d.turn++ % tiers.length];
    const before = s.cases.length;
    for (const name of new Set([tier, ...tiers])) {
      dispatch(s, name, true, true);
      if (s.cases.length > before) break;
    }
    d.callAt = s.cases.length > before ? now(s) + 12 * hour : null;
    if (s.cases.length > before) {
      report(s, "112 • nowe zgłoszenie w dyżurce");
      signal(s, "112 • nowe zgłoszenie na tablicy dyżurki");
    }
  }
}
function jump(s, until, advance) {
  const previous = s.auditLog.length,
    from = s.clock.isoNow;
  while (now(s) < until) {
    const next = Math.min(
      until,
      s.duty.callAt || Infinity,
      s.duty.weatherAt,
      ...s.pendingActions
        .map((x) => Date.parse(x.endIso))
        .filter((t) => t > now(s)),
    );
    advance(s, Math.max(now(s) + 1000, next));
    cycle(s);
  }
  s.auditLog.splice(previous);
  if (until - Date.parse(from) >= minute)
    s.auditLog.push({ from, to: s.clock.isoNow });
}
export function tick(s, elapsed, wall, advance) {
  const expired = s.vote && wall >= s.vote.until;
  if (expired) clearVote(s, "Czas na głosowanie minął");
  if (!s.duty || s.clock.pausedBy || elapsed < 1000 || !active(s).length)
    return !!expired;
  const before = now(s),
    end = before + Math.floor(elapsed / 1000) * 1000;
  const boundary =
    Math.floor(before / minute) !== Math.floor(end / minute) ||
    critical(s)?.at <= end ||
    s.duty.weatherAt <= end;
  if (boundary) jump(s, end, advance);
  else s.clock.isoNow = iso(end);
  return boundary || !!expired;
}
function skip(s, p, duration, advance) {
  const stop = critical(s);
  const target = duration ? now(s) + duration * minute : stop?.at;
  check(Number.isFinite(target), "Wybierz czas oczekiwania");
  const reason = stop && stop.at <= target ? stop.why : null;
  const at = reason ? stop.at : target;
  const count = Math.ceil((at - now(s)) / minute);
  jump(s, at, advance);
  delete s.vote;
  signal(
    s,
    reason
      ? "Zatrzymano czas • " + reason
      : p.name + " • przewinięto o " + count + " min",
  );
}
function ready(s, p, b, advance) {
  if (b.afk === true || b.ready === false) {
    p.afk = b.afk === true;
    participantsChanged(s);
    return;
  }
  check(!s.vote, "Głosowanie już trwa");
  check(!s.clock.pausedBy, "Najpierw wznów zegar");
  p.afk = false;
  const minutes = b.minutes == null ? null : Number(b.minutes);
  if (minutes === null && !s.pendingActions.length && !s.duty.callAt)
    return signal(s, "Nie ma oczekujących zadań. Wybierz odstęp czasu.");
  check(
    minutes === null ||
      (Number.isInteger(minutes) && minutes > 0 && minutes <= 10080),
  );
  const voters = eligible(s);
  if (voters.length < 2) return skip(s, p, minutes, advance);
  const target = minutes ? now(s) + minutes * minute : critical(s).at;
  s.vote = {
    id: uuid(),
    owner: p.id,
    name: p.name,
    minutes: minutes || Math.ceil((target - now(s)) / minute),
    target: iso(target),
    until: Date.now() + 30000,
    members: voters.map((x) => ({
      id: x.id,
      name: x.name,
      yes: x.id === p.id,
    })),
  };
}
function ballot(s, p, b, advance) {
  const v = check(
    s.vote && b.id === s.vote.id && s.vote,
    "Głosowanie zakończone",
  );
  if (Date.now() >= v.until) return clearVote(s, "Czas na głosowanie minął");
  const member = check(v.members.find((x) => x.id === p.id));
  if (b.answer === "cancel") {
    check(p.id === v.owner);
    return clearVote(s, p.name + " anuluje przewinięcie czasu");
  }
  if (b.answer === "no")
    return clearVote(s, p.name + " odrzuca przewinięcie czasu");
  check(b.answer === "yes");
  member.yes = true;
  if (v.members.every((x) => x.yes))
    skip(
      s,
      v,
      Math.max(1 / 60, (Date.parse(v.target) - now(s)) / minute),
      advance,
    );
}
function witnessLocation(c, index) {
  const slots = c.slots.filter((x) => knownSlot(c, x));
  return slots[index % slots.length]?.id;
}
export function decorateDuty(s, p, state) {
  state.team.availableVehicles = Math.max(
    0,
    s.team.fieldVehiclesTotal - s.pendingActions.filter((x) => x.car).length,
  );
  state.team.npcSupport = state.team.npcSupport.map((x) => ({ ...x }));
  state.events = s.world.activeCityEvents.map(
    (k) => weather.find((x) => x.state === k)?.label || "Komunikat miejski",
  );
  const mine = s.interviews.find((x) => x.participants.includes(p.id));
  const task = s.pendingActions.find((a) => a.actorId === p.id);
  state.position = position(p);
  state.focus = p.focus;
  state.currentLocation = poi(s, place(s, p.location));
  state.bulletin = s.bulletin;
  state.vote = s.vote;
  state.wall = Date.now();

  state.pool = Object.fromEntries(
    ["MAIN", "SIDE", "MICRO", "TUTORIAL"].map((tier) => [
      tier,
      templates.filter((x) => x.tier === tier).length,
    ]),
  );
  state.activity = mine
    ? {
        caseId: mine.caseId,
        label: mine.formal ? "Przesłuchanie do protokołu" : "Rozpytanie",
        talk: true,
      }
    : task && { caseId: task.caseId, label: task.label, endIso: task.endIso };
  for (const player of state.team.players) {
    const x = s.team.players.find((y) => player.id === y.id);
    player.site = poi(s, place(s, x.location)).name;
    player.position = position(x);
    player.focus = x.focus || s.cases.find((c) => !c.closed)?.id;
    player.coords = place(s, x.location)?.coords;
  }
  for (const x of state.team.npcSupport) {
    const a = s.pendingActions.find((a) => a.actorId === x.id);
    if (a) x.returnAt = a.endIso;
  }
  for (const x of state.cases) {
    const c = s.cases.find((y) => y.id === x.id);
    const next = escalation(s, c);
    if (!c.closed && Number.isFinite(next)) x.next = iso(next);
    for (const person of x.people) {
      const meeting = s.interviews.find(
        (i) => i.caseId === c.id && i.index === person.index,
      );
      const call = s.pendingActions.find(
        (a) =>
          a.type === "summons" && a.caseId === x.id && a.index === person.index,
      );
      person.site = poi(
        s,
        place(s, witnessLocation(c, person.index)) || place(s, HQ),
      ).name;
      person.arrival = call?.endIso;
      person.present = !!c.summoned?.includes(person.index);
      person.local =
        !person.present && witnessLocation(c, person.index) === p.location;
      person.ongoing = meeting?.formal && meeting.participants.length < 2;
    }
  }
  if (state.interview) {
    state.interview.mirror = mine.mirror === p.id;
    state.interview.suggestions = mine.suggestions || [];
  }
  return state;
}

export function operate(s, p, path, b, classic, advance) {
  const run = () => classic(s, p, path, b);
  if (path === "ready") return ready(s, p, b, advance);
  if (path === "vote") return ballot(s, p, b, advance);
  if (path === "pause") {
    s.clock.pausedBy = s.clock.pausedBy ? null : p.name;
    delete s.vote;
    signal(
      s,
      s.clock.pausedBy ? "Zegar wstrzymany przez " + p.name : "Wznowiono zegar",
    );
    return;
  }
  const mine = s.interviews.find((i) => i.participants.includes(p.id));
  const task = s.pendingActions.find((a) => a.actorId === p.id);
  if (path === "activity/cancel") {
    if (mine)
      operate(
        s,
        p,
        "interviews/" + mine.id + "/close",
        { caseId: mine.caseId },
        classic,
        advance,
      );
    if (task) {
      if (task.type === "micro")
        s.cases.find((x) => x.id === task.caseId).committed = false;
      s.pendingActions = s.pendingActions.filter((x) => x !== task);
    }
    return;
  }
  if (path === "room") {
    check(p.location === HQ && rooms.includes(b.room));
    check(!mine && !task, "Zakończ czynność przed wyjściem");
    p.room = b.room;
    return;
  }
  if (path === "dispatch") {
    if (b.tier === "SLICE" && p.location !== HQ)
      operate(s, p, "field", { code: "travel", poiId: HQ }, classic, advance);
    run();
    p.focus = s.cases.at(-1).id;
    signal(s, "112 • przyjęto nowe zgłoszenie");
    return;
  }
  const c = s.cases.find((x) => x.id === b.caseId && !x.closed);
  if (path === "focus") {
    check(s.cases.some((x) => x.id === b.caseId));
    p.focus = b.caseId;
    return;
  }
  if (path === "summon") {
    check(
      p.location === HQ && ["BIURO", "DYZURKA", undefined].includes(p.room),
      "Skorzystaj z telefonu na komendzie",
    );
    const n = check(
      c && Number.isInteger(b.index) && spec(c).interviews?.[b.index],
    );
    check(
      available(c, n) &&
        !c.silenced.includes(b.index) &&
        !c.summoned?.includes(b.index),
    );
    check(
      ![...s.interviews, ...s.pendingActions].some(
        (x) => x.caseId === c.id && x.index === b.index,
      ),
      "Osoba już wezwana lub w trakcie rozmowy",
    );
    s.pendingActions.push({
      id: uuid(),
      type: "summons",
      caseId: c.id,
      index: b.index,
      label: "Wezwanie • " + n.name,
      startIso: s.clock.isoNow,
      endIso: iso(now(s) + 30 * minute),
    });
    return;
  }
  const spend = (end, label) => {
    const minutes = Math.ceil((end - now(s)) / minute);
    delete s.vote;
    signal(s, p.name + " • " + label + " (+" + minutes + " min)");
    jump(s, end, advance);
  };
  if (path.startsWith("interviews/")) {
    check(c);
    if (path === "interviews/start") {
      const formal = position(p) === "KOMENDA:SALA";
      const other = s.interviews.find(
        (x) => x.caseId === c.id && x.index === b.index,
      );
      const present = c.summoned?.includes(b.index);
      if (formal)
        check(present && (!other || other.formal), "Najpierw wezwij rozmówcę");
      else
        check(
          p.location !== HQ &&
            !present &&
            !other &&
            witnessLocation(c, b.index) === p.location,
          "Rozmówcy tu nie ma",
        );
      classic(s, p, path, { ...b, formal });
      if (other) {
        other.mirror = p.id;
        return;
      }
      p.focus = c.id;
      spend(
        now(s) + (formal ? 15 : 5) * minute,
        formal ? "Przesłuchanie" : "Rozpytanie",
      );
      return;
    }
    const [, id, op] = path.split("/");
    check(mine && id === mine.id && mine.caseId === c.id);
    if (mine.mirror === p.id) {
      if (op === "close") {
        mine.participants = mine.participants.filter((x) => x !== p.id);
        delete mine.mirror;
        return;
      }
      check(op === "suggest");
      const card = check(
        s.board.evidenceBlocks.find(
          (x) => x.caseId === c.id && x.id === b.blockId,
        ),
      );
      (mine.suggestions ??= []).push({
        name: p.name,
        quote: card.quote,
        id: card.id,
      });
      return;
    }
    check(op !== "switch-mode", "Wezwij rozmówcę do sali przesłuchań");
    const result = run();
    if (op !== "close") spend(now(s) + 5 * minute, "Rozmowa");
    return result;
  }
  if (path === "field") {
    const dest = poi(s, check(place(s, b.poiId)));
    if (!b.delegate)
      check(!mine && !task, "Wróć do aktywnej czynności lub ją zakończ");
    check(
      dest.actions.includes(b.code) ||
        (b.code === "rest" && b.delegate) ||
        (b.code === "owner" && !b.delegate && p.location === b.poiId),
      "Niedostępna czynność w tej lokalizacji",
    );
    const local = (x) =>
      !x.closed && x.slots.some((y) => y.id === b.poiId && knownSlot(x, y));
    const target =
      c && local(c)
        ? c
        : s.cases.find(local) || c || s.cases.find((x) => !x.closed);
    if (!target && b.code === "travel" && b.poiId === HQ) {
      const end =
        now(s) +
        (5 +
          Math.ceil(
            distance(place(s, p.location).coords, place(s, HQ).coords) / 550,
          )) *
          minute;
      s.trip = {
        id: uuid(),
        playerId: p.id,
        position: "IN_TRANSIT",
        destination: dest.name,
        poiId: HQ,
        eta: iso(end),
      };
      spend(end, dest.name);
      p.location = HQ;
      p.room = "BIURO";
      return;
    }
    classic(s, p, path, { ...b, caseId: target?.id });
    if (b.delegate) return;
    const a = s.pendingActions.at(-1);
    if (p.location !== a.poiId)
      s.trip = {
        id: a.id,
        playerId: p.id,
        position: "IN_TRANSIT",
        destination: dest.name,
        poiId: a.poiId,
        eta: a.endIso,
      };
    if (local(target) || !c) p.focus = target.id;
    spend(Date.parse(a.endIso), a.label);
    if (p.location === HQ) p.room = "BIURO";
    return;
  }
  return run();
}

import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { setup, safe } from "./common.mjs";
import {
  fresh,
  templates,
  spec,
  scale,
  publicProfiles,
  atlas,
  now,
  hour,
  poi,
  inRegion,
} from "../../backend/m04/world.mjs";
import {
  command,
  view,
  documents,
  advance,
} from "../../backend/m04/engine.mjs";
import { HQ, initialize, critical, tick } from "../../backend/m04/duty.mjs";
import { valid } from "../../frontend/m04/atlas.js";
function fixture(n = 1, sandbox = false) {
  const s = fresh({ sandbox, rngSeed: 123 });
  initialize(s);
  const [p, q] = (s.team.players = publicProfiles
    .slice(0, n)
    .map(({ id }, i) => ({
      id: "officer" + i,
      profileId: id,
      online: true,
      name: "Oficer " + i,
      location: HQ,
    })));
  scale(s);
  const c = s.cases[0];
  const run = (path, b = {}, actor = p) =>
    command(s, actor, path, { caseId: c.id, ...b });
  return { s, p, q, c, run };
}
test("M04.8 • chronologia, rozdzielone karty i rzeczywiste trafienia Zakreślacza dla całej puli", () => {
  for (const t of templates)
    for (const seed of t.truth_seeds || [null]) {
      const { s, c, run } = fixture();
      c.id = t.case_id;
      c.selectedSeedId = seed?.seed_id || null;
      c.start = s.clock.isoNow = "2025-01-03T08:30:00+01:00";
      const data = spec(c),
        raw = data.documents || [];
      c.docs = raw.map((x) => x.doc_id);
      for (const useRealPoiNames of [true, false]) {
        s.config.useRealPoiNames = useRealPoiNames;
        const cards = documents(s, c);
        assert.equal(new Set(cards.map((x) => x.doc_id)).size, cards.length);
        if (t === templates[3])
          assert.equal(
            cards.filter(
              (x) =>
                x.doc_id === raw[0].doc_id ||
                x.doc_id.startsWith(raw[0].doc_id + "_PART"),
            ).length,
            4,
          );
        let count = 0;
        for (const d of cards) {
          const text = d.title + " " + d.raw_text;
          assert.ok(!/\([^()]*!\)/.test(text));
          for (const [stamp] of text.matchAll(
            /\b(?:\d{2}\.\d{2}\.\d{4}|\d{4}-\d{2}-\d{2})\b/g,
          )) {
            const day = stamp.includes(".")
              ? stamp.split(".").reverse().join("-")
              : stamp;
            assert.ok(day <= s.clock.isoNow.slice(0, 10));
          }
          for (const a of d.hidden_evidence_anchors) {
            count++;
            const quote = d.raw_text.slice(a.start_offset, a.end_offset);
            assert.ok(!!quote && quote === a.exact_span_text);
            run("board/evidence-blocks", {
              docId: d.doc_id,
              startOffset: a.start_offset,
              endOffset: a.end_offset,
              quote,
              playerLabel: "Materiał",
            });
            assert.ok(
              s.board.evidenceBlocks.at(-1).matchedAnchorId === a.anchor_id,
            );
          }
        }
        assert.equal(
          count,
          raw.reduce((n, x) => n + x.hidden_evidence_anchors.length, 0),
        );
      }
    }
});
test("M04.8 • wspólna mapa, poprawne współrzędne i akcje instytucji", async (t) => {
  const { s } = fixture();
  for (const x of atlas.places) {
    const point = poi(s, x);
    assert.ok(inRegion(point.coords) && valid(point));
    assert.ok(
      !/lokacja fabularna|BTS_|M04|_woda_|_prawo_/.test(JSON.stringify(point)),
    );
    if (point.official) assert.deepEqual(point.actions, ["travel"]);
  }
  for (const [lat, lng] of [
    [0, 0],
    [18.5, 54.4],
    [54.1, 18.55],
    [54.5, 20],
    [NaN, 18.54],
  ])
    assert.ok(!valid({ coords: { lat, lng } }));
  const { api } = await setup(t);
  const p = await api("sessions", { mode: "solo" });
  const places = await api("places", null, p);
  assert.ok(places.places.length >= atlas.places.length);
  assert.ok(places.categories.every((x) => !x.includes("_")));
  const { cameras } = await api("cameras/public", null, p);
  assert.ok(cameras.length && cameras.every((c) => valid({ coords: c })));
});
test("M04.8 • niezależne pozycje, dyspozycja, meldunek i przerwanie rozmowy", () => {
  const { s, p, q, c, run } = fixture(2);
  const before = now(s),
    state = view(s, p),
    poiId = state.cases[0].locations[0].poi_id;
  assert.equal(state.team.npcSupport.length, 6);
  const delegate = state.team.npcSupport[0].id;
  run("field", { poiId, code: "observe", delegate, hours: 4 });
  assert.ok(
    !view(s, p).activity && s.pendingActions.length === 1 && now(s) === before,
  );
  assert.throws(() => run("interviews/start", { index: 0 }));
  run("field", { poiId, code: "quiet" });
  assert.ok(now(s) > before && !s.vote);
  assert.equal(view(s, p).position, "FIELD:" + poiId);
  assert.equal(view(s, q).position, "KOMENDA:BIURO");
  const local = view(s, p).cases[0].people.find((x) => x.local);
  assert.ok(local);
  run("interviews/start", { index: local.index });
  assert.ok(view(s, p).activity.talk);
  run("activity/cancel");
  assert.ok(!view(s, p).activity && !view(s, p).interview);
  const end = Date.parse(s.pendingActions[0].endIso);
  run("ready", { minutes: 600 });
  run("vote", { answer: "yes", id: s.vote.id }, q);
  assert.equal(now(s), end);
  assert.ok(!s.pendingActions.length && !s.vote);
});
test("M04.8 • pełny dyżur i przyjęcie zgłoszenia każdej kategorii", () => {
  const { s, p, run } = fixture(1, true);
  const initial = s.cases.length;
  for (const tier of ["MAIN", "SIDE", "MICRO"]) run("dispatch", { tier });
  assert.equal(s.cases.length, initial + 3);
  assert.equal(
    Object.values(view(s, p).pool).reduce((a, b) => a + b),
    templates.length,
  );
  assert.ok(
    ["MAIN", "SIDE", "MICRO"].every((tier) =>
      s.cases.some((x) => x.tier === tier && !x.closed),
    ),
  );
  const time = s.duty.callAt;
  while (now(s) < time) run("ready", { minutes: 360 });
  assert.equal(now(s), time);
  assert.equal(s.cases.length, initial + 4);
});
test("M04.8 • wezwanie, stawiennictwo, sala i karta zza lustra", () => {
  const { s, p, q, run } = fixture(2);
  const data = view(s, p).cases[0],
    index = data.people[0].index;
  run("room", { room: "SALA" });
  assert.throws(() => run("interviews/start", { index }));
  run("summon", { index }, q);
  const before = now(s);
  run("ready", { minutes: 60 });
  run("vote", { id: s.vote.id, answer: "yes" }, q);
  assert.equal(now(s) - before, hour / 2);
  run("interviews/start", { index });
  assert.ok(s.interviews[0].formal);
  run("room", { room: "SALA" }, q);
  run("interviews/start", { index }, q);
  assert.ok(view(s, q).interview.mirror);
  const d = data.documents[0];
  run(
    "board/evidence-blocks",
    {
      docId: d.id,
      startOffset: 0,
      endOffset: 15,
      quote: d.text.slice(0, 15),
      playerLabel: "Kopia",
    },
    q,
  );
  const blockId = s.board.evidenceBlocks[0].id;
  run("interviews/" + s.interviews[0].id + "/suggest", { blockId }, q);
  assert.equal(view(s, p).interview.suggestions.length, 1);
  run("activity/cancel", {}, q);
  assert.ok(view(s, p).interview);
  run("activity/cancel");
  assert.ok(!s.interviews.length);
});
test("M04.8 • zegar, pauza, wygasanie zgody i AFK", () => {
  const { s, p, q, run } = fixture(2);
  const start = now(s);
  tick(s, 65000, Date.now(), advance);
  assert.equal(now(s), start + 65000);
  run("pause");
  tick(s, 60000, Date.now(), advance);
  assert.equal(now(s), start + 65000);
  run("pause");
  run("ready", { minutes: 15 });
  tick(s, 1000, s.vote.until, advance);
  assert.ok(!s.vote);
  run("ready", { afk: true }, q);
  run("ready", { minutes: 15 });
  assert.equal(now(s) - start, 966000);
  assert.ok(!s.vote);
  safe(view(s, p));
});
test("M04.8 • dwa okna gry, obecność, głosowanie, ponowne połączenie", async (t) => {
  const { url } = await setup(t);
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-gpu"],
  });
  t.after(() => browser.close());
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  for (const page of [a, b]) {
    page.setDefaultTimeout(5500);
    await page.route("https://**/*", (r) => r.abort());
  }
  await a.goto(url);
  assert.equal(await a.locator("#session-label").isVisible(), false);
  await a.click("#coop");
  await a.click("#confirm-officer");
  await a.waitForSelector("#case");
  await b.goto(a.url());
  await b.click("#join");
  await b.locator(".officer").nth(1).click();
  await b.click("#confirm-officer");
  await b.waitForSelector("#case");
  const click = (page, op) =>
    page
      .locator('[data-do="' + op + '"]')
      .first()
      .click();
  await click(b, "room:GARAZ");
  await a.waitForFunction(() =>
    document
      .querySelector('[data-do="room:GARAZ"]')
      .textContent.includes(" · "),
  );
  await click(a, "pause");
  await b.getByText("Wznów", { exact: true }).waitFor();
  await click(b, "pause");
  await a.getByText("Ⅱ Pauza", { exact: true }).waitFor();
  for (const response of ["no", "cancel", "yes"]) {
    await a.selectOption("#wait", "15");
    await click(a, "ready");
    await Promise.all(
      [a, b].map((page) => page.waitForSelector("#vote[open]")),
    );
    await click(response === "cancel" ? a : b, "vote:" + response);
    await Promise.all(
      [a, b].map((page) => page.waitForSelector("#vote", { state: "hidden" })),
    );
  }
  await click(b, "page:3");
  await b.waitForSelector("#atlas .leaflet-gminy-pane path", {
    state: "attached",
  });
  await b.waitForSelector("#atlas .bay", { state: "attached" });
  assert.equal(
    await b.locator("#atlas .bay").getAttribute("fill-opacity"),
    "0",
  );
  await click(b, "field:travel");
  await b.waitForSelector(".field-view");
  assert.ok(!(await a.locator("#vote").isVisible()));
  await b.reload();
  await b.waitForSelector(".field-view");
  assert.ok(await a.locator(".room").isVisible());
});
test("M04.8 • telefon aktualizuje wezwanie, po F5 można wrócić za lustro", async (t) => {
  const { url } = await setup(t);
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-gpu"],
  });
  t.after(() => browser.close());
  const [page, guest] = await Promise.all([
    browser.newPage(),
    browser.newPage(),
  ]);
  for (const p of [page, guest]) p.setDefaultTimeout(6000);
  const click = (p, op) =>
    p
      .locator('[data-do="' + op + '"]')
      .first()
      .click();
  await page.goto(url);
  await page.click("#coop");
  await page.check("[name=duty][value=tutorial]");
  await page.click("#confirm-officer");
  await page.waitForSelector("#case");
  await guest.goto(page.url());
  await guest.click("#join");
  await guest.locator(".officer").nth(1).click();
  await guest.click("#confirm-officer");
  await guest.waitForSelector("#case");
  await click(page, "guide:skip");
  await click(guest, "guide:skip");
  await click(page, "phone");
  const contacts = page.locator('#contacts [data-do^="summon:"]');
  const before = await contacts.count();
  await contacts.first().click();
  await page.waitForFunction(() =>
    document.querySelector("#contacts").textContent.includes("Stawi"),
  );
  assert.equal(await contacts.count(), before - 1);
  await click(page, "cancel");
  await click(page, "ready");
  await click(guest, "vote:yes");
  await page.waitForSelector("#vote", { state: "hidden" });
  for (const p of [page, guest]) {
    await click(p, "room:SALA");
    await click(p, "page:6");
    await p.locator('[data-do^="talk:"]').first().click();
    await p.waitForSelector(".conversation");
  }
  await guest.waitForSelector('[data-do="suggest"]');
  await guest.reload();
  await click(guest, "activity");
  await guest.waitForSelector('[data-do="suggest"]');
  await click(guest, "abort");
  await page.waitForSelector(".conversation");
  await click(page, "close");
  await page.waitForSelector(".active-task", { state: "hidden" });
});

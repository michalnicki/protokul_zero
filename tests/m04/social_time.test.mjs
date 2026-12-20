import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { chromium } from "playwright";
import {
  dir,
  fresh,
  hour,
  iso,
  advanceWorld,
  road,
  templates,
} from "../../backend/m04/world.mjs";
import { migrate, openSocial, source } from "../../backend/m04/social_db.mjs";
import { createSocial } from "../../backend/m04/social.mjs";
import { emitSocial, actionSocial } from "../../backend/m04/social_events.mjs";
import { setup, safe } from "./common.mjs";

function temporary(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "m04-sqlite-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
const post = (id, at, options = {}) => ({
  id,
  author_id: "person",
  group_id: "group",
  city: "City",
  district: "North",
  tags: ["tag"],
  content: "Synthetic " + id,
  publish_at_hour: at,
  ...options,
});
function fixture(t, posts) {
  let service;
  t.after(() => service?.close());
  const root = temporary(t);
  const f = path.join(root, "pack.json"),
    lines = path.join(root, "more.jsonl");
  fs.writeFileSync(
    f,
    JSON.stringify({
      profiles: [
        {
          id: "person",
          name: "Anna Test",
          handle: "@test",
          bio: "Test",
          city: "City",
          district: "North",
        },
      ],
      groups: [{ id: "group", name: "Group" }],
    }),
  );
  fs.writeFileSync(lines, posts.map((p) => JSON.stringify(p)).join("\n"));
  migrate(root, [f, lines]);
  service = createSocial(root);
  return { root, service, files: [f, lines] };
}
const feed = (service, s, q = {}, player, id = null) =>
  service.read(s, id, new URLSearchParams(q), player);
const move = (s, n) => {
  s.clock.isoNow = iso(Date.parse(s.cases[0].start) + n * hour);
};
test("SQLite • migracja pakietu 15, zgodność FTS5 i bezpieczny ponowny import", (t) => {
  const root = temporary(t),
    files = [path.join(dir, source)];
  const a = migrate(root, files),
    b = migrate(root, files);
  assert.deepEqual(a, b);
  assert.equal(b.profiles, 220);
  assert.equal(b.posts, 445);
  assert.equal(b.comments, 381);
  assert.equal(b.posts_fts, b.posts);
  const db = openSocial(root);
  try {
    assert.match(
      db.prepare("SELECT sql FROM sqlite_master WHERE name='posts_fts'").get()
        .sql,
      /fts5/i,
    );
    assert.equal(
      db.prepare("PRAGMA integrity_check").get().integrity_check,
      "ok",
    );
    assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
  } finally {
    db.close();
  }
});
test("SQLite • harmonogram, pogoda, opóźnione komentarze, kursor i pełny tekst", (t) => {
  const { service, root, files } = fixture(t, [
    post("old", -5, { trigger_type: "PRE_CASE" }),
    post("later", 2, {
      comments: [
        { author_id: "person", text: "Łączność testowa", offset_min: 30 },
      ],
    }),
    post("middle", 18),
    post("late", 65),
    post("wet", 3, { trigger_type: "WEATHER", weather_req: "HEAVY_RAIN" }),
    post("city", 5, {
      trigger_type: "WEATHER",
      weather_req: "DERBY_MATCH_DAY",
    }),
  ]);
  assert.equal(migrate(root, files).comments, 1);
  const s = fresh({}),
    caseId = s.cases[0].id;
  const read = (q = {}) => feed(service, s, q);
  assert.equal(read().total, 1);
  assert.equal(read({ scope: "shift" }).total, 0);
  assert.equal(read({ q: "later" }).total, 0);
  assert.throws(() => service.save(s, { caseId, postId: "later" }));
  move(s, 2);
  const first = read({ limit: 1 });
  assert.equal(first.posts[0].id, "later");
  assert.equal(first.posts[0].comments.length, 0);
  assert.equal(read({ q: "lacznosc" }).total, 0);
  assert.equal(read({ q: "Synthetic later" }).total, 1);
  assert.equal(read({ q: '" ( *' }).total, 2);
  move(s, 2.5);
  assert.equal(read({ q: "lacznosc" }).posts[0].comments.length, 1);
  move(s, 18);
  assert.equal(
    read({ limit: 1, cursor: first.nextCursor, page: 2 }).posts[0].id,
    "old",
  );
  assert.equal(read().total, 3);
  s.world.weather = "HEAVY_RAIN";
  s.world.activeCityEvents = ["DERBY_MATCH_DAY"];
  assert.equal(read().total, 5);
  s.world.weather = "CLEAR";
  assert.ok(!read().posts.some((x) => x.id === "wet"));
  move(s, 64.99);
  assert.equal(read({ q: "late", scope: "shift" }).total, 1);
  move(s, 65);
  assert.equal(read().posts[0].id, "late");
  move(s, 110);
  assert.equal(read({ scope: "archive" }).total, 1);
  assert.equal(
    read({
      city: "City",
      district: "North",
      tag: "tag",
      group: "group",
      scope: "shift",
    }).total,
    4,
  );
});
test("SQLite • wariant, otwarcie, akcja, wyciek, eskalacja i wynik są izolowane we wszystkich ścieżkach", (t) => {
  const s = fresh({}),
    c = s.cases[0],
    player = {};
  c.selectedSeedId = "B";
  delete c.socialEvents;
  const gated = (
    id,
    trigger_type,
    trigger_value,
    seed_id = "B",
    case_id = c.id,
  ) => post(id, 0, { case_id, trigger_type, trigger_value, seed_id });
  const { service } = fixture(t, [
    gated("open", "ON_OPEN", null),
    gated("shared", "ON_OPEN", null, null),
    gated("forbidden", "ON_OPEN", null, "A"),
    gated("absent", "ON_OPEN", null, "B", "unknown"),
    gated("inspect", "ON_PLAYER_ACTION", "on_action:inspect/TEST"),
    gated("response", "ON_PLAYER_ACTION", "on_leak"),
    gated("development", "ON_ESCALATION", "change"),
    gated("finish", "ON_CLOSE", "strong"),
    gated("other", "ON_CLOSE", "weak"),
    gated("dismiss", "ON_CLOSE", "dismissed"),
  ]);
  const read = () => feed(service, s, {}, player);
  const initial = read();
  safe(initial);
  assert.equal(initial.total, 2);
  assert.equal(initial.unread_social_count, 2);
  service.markRead(s, player);
  assert.equal(read().unread_social_count, 0);
  actionSocial(s, c, "inspect", "TEST");
  assert.equal(read().unread_social_count, 1);
  assert.equal(
    service.markRead(s, player, { portalRevision: initial.portalRevision })
      .marked,
    false,
  );
  move(s, 8.5);
  emitSocial(s, c, "on_leak");
  move(s, 15);
  emitSocial(s, c, "on_escalation:change");
  assert.equal(read().posts[0].id, "development");
  assert.equal(c.socialEvents.on_leak.triggered_at_hour, 8.5);
  assert.equal(read().total, 5);
  move(s, 30);
  c.closed = true;
  c.result = { grade: "STRONG_INDICTMENT" };
  const end = read();
  safe(end);
  assert.equal(end.total, 6);
  assert.equal(end.posts[0].id, "finish");
  assert.equal(Date.parse(end.posts[0].at), Date.parse(s.clock.isoNow));
  assert.ok(
    !/triggered_at_hour|trigger_value|seed_id/.test(JSON.stringify(end)),
  );
  for (const id of ["forbidden", "absent", "other", "dismiss"]) {
    assert.equal(feed(service, s, { q: id }, player, "person").total, 0);
    assert.equal(feed(service, s, { q: id }, player).total, 0);
    const other = {
      ...s,
      cases: [
        ...s.cases,
        { id: "new", flags: {}, start: c.start, history: [] },
      ],
    };
    assert.throws(() => service.save(other, { caseId: "new", postId: id }));
  }
});
test("Długi krok zegara emituje eskalację w godzinie zdarzenia, bez duplikatów", () => {
  const s = fresh({ tutorialEnabled: false });
  const c = s.cases.find((x) => x.id === road.case_id);
  assert.ok(c);
  const e = road.escalation_clock[0];
  const hours = e.hours_from_start ?? e.hours;
  move(s, hours + 9);
  advanceWorld(s);
  assert.equal(c.socialEvents.on_escalation.triggered_at_hour, hours);
  const n = s.socialSerial;
  advanceWorld(s);
  assert.equal(s.socialSerial, n);
});
test("API • osobne odczyty graczy, upływ 70 h, akcja po zakończeniu czynności", async (t) => {
  const { api } = await setup(t);
  const a = await api("campaigns", {}),
    id = a.state.campaignId;
  const b = await api("campaigns/" + id + "/join", {});
  const state = (p) => api("campaigns/" + id + "/state", null, p);
  const read = (p) => api("social/mark-read", {}, p);
  assert.ok((await state(a)).unread_social_count > 0);
  assert.equal((await read(a)).state.unread_social_count, 0);
  assert.ok((await state(b)).unread_social_count > 0);
  await read(b);
  const c = a.state.cases[0];
  await api(
    "field",
    { caseId: c.id, poiId: c.locations[0].poi_id, code: "camera" },
    a,
  );
  const ready = (p, minutes) =>
    api("campaigns/" + id + "/ready", { ready: true, minutes }, p);
  await ready(a, 10);
  await ready(b, 10);
  assert.equal((await state(a)).unread_social_count, 0);
  await ready(a, 120);
  await ready(b, 120);
  const info = await api("social/feed?scope=shift", null, a);
  assert.ok(info.posts.some((p) => p.at === info.now));
  await ready(a, 4200);
  await ready(b, 4200);
  const long = await api("social/feed?scope=shift", null, a);
  assert.ok(long.currentHour >= 70 && long.total > info.total);
  const counter = (await state(b)).unread_social_count;
  assert.equal((await read(a)).state.unread_social_count, 0);
  assert.ok(counter > 0);
  assert.equal((await state(b)).unread_social_count, counter);
});
test("FTS5 • strona i zapytania poniżej 100 ms dla 10 000 wpisów z komentarzami", (t) => {
  const { service } = fixture(
    t,
    Array.from({ length: 10000 }, (_, i) =>
      post("test" + i, -i / 10, {
        comments: [
          {
            author_id: "person",
            text: i === 8987 ? "Kontrolny wynik" : "Odpowiedź",
            offset_min: 0,
          },
        ],
      }),
    ),
  );
  const s = fresh({});
  for (const [q, n] of [
    ["", 10000],
    ["kontrolny", 1],
    ["Synthetic", 10000],
  ]) {
    const start = performance.now(),
      data = feed(service, s, { q });
    const ms = performance.now() - start;
    assert.equal(data.total, n);
    assert.equal(data.posts.length, Math.min(n, 25));
    t.diagnostic("FTS5 " + n + " / " + ms.toFixed(1) + " ms");
    assert.ok(ms < 100);
  }
});
test("Portal • licznik, odświeżanie i zakres bez utraty filtrów", async (t) => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-gpu"],
  });
  t.after(() => browser.close());
  const { url } = await setup(t);
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(4500);
  await page.goto(url);
  await page.click("#tutorial");
  await page.waitForSelector(".social-unread");
  await page.click('.hot[data-do="page:8"]');
  await page.waitForSelector(".feed article");
  await page.waitForSelector(".social-unread", { state: "detached" });
  await page.selectOption("[name=scope]", "archive");
  await page.waitForFunction(() =>
    document.querySelector(".feed .result-total")?.textContent.includes("426"),
  );
  await page.click(".facets summary");
  await page.selectOption("[name=city]", { index: 1 });
  await page.waitForSelector("[name=city] option[selected]", {
    state: "attached",
  });
  const city = await page.inputValue("[name=city]");
  await page.selectOption("#wait", "360");
  await page.click('[data-do="ready"]');
  await page.waitForSelector(".social-unread");
  await page.click("[data-refresh]");
  await page.waitForSelector(".social-unread", { state: "detached" });
  assert.equal(await page.inputValue("[name=city]"), city);
  assert.equal(await page.inputValue("[name=scope]"), "archive");
  await page.selectOption("[name=scope]", "shift");
  await page.waitForSelector("[data-refresh]", { state: "hidden" });
});

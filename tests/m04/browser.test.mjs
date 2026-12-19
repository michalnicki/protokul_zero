import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { setup, safe } from "./common.mjs";
import { slice, context, hour } from "../../backend/m04/world.mjs";
let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-gpu"],
  });
});
after(async () => await browser?.close());
async function play(t, index) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  t.after(async () => await page.close());
  const { url } = await setup(t);
  page.setDefaultTimeout(4500);
  let s,
    frames = 0,
    responses = 0;
  const errors = [],
    pending = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      try {
        safe(JSON.parse(payload));
        frames++;
      } catch (e) {
        errors.push(e.message);
      }
    }),
  );
  page.on("response", (r) => {
    if (r.url().includes("/api/"))
      pending.push(
        r
          .json()
          .then((data) => {
            safe(data);
            responses++;
            if (!r.ok()) errors.push(data.error);
          })
          .catch((e) => errors.push(e.message)),
      );
  });
  t.after(async () => {
    await Promise.all(pending);
    assert.deepEqual(errors, []);
    assert.ok(frames > 0 && responses > 1);
  });
  const module = slice.modules[index],
    id = module.case_id;
  const click = (op) =>
    page
      .locator('[data-do="' + op + '"]')
      .first()
      .click();
  const tab = (i) => click("page:" + i);
  const choose = (key, value) => page.selectOption("#" + key, value);
  async function action(op) {
    const response = page.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().includes("/api/"),
    );
    if (op[0] === "#") await page.click(op);
    else await click(op);
    const r = await response,
      j = await r.json();
    assert.equal(r.status(), 200, op + " " + j.error);
    if (j.state) s = j.state;
    await page.waitForFunction(
      () => !document.querySelector("[role=alert]:not([hidden])"),
    );
    return j;
  }
  await page.goto(url);
  await action(index ? "#road" : "#tutorial");
  await page.locator("header b").waitFor();
  const current = () => s.cases.find((x) => x.id === id);
  const ready = async () => action("ready");
  const visit = async (n, op) => {
    await tab(3);
    await choose("dest", current().locations[n].poi_id);
    await action("field:" + op);
    await ready();
  };
  const mark = async (n, k, label) => {
    const d = module.documents[n];
    await tab(1);
    await choose("doc", d.doc_id);
    const paper = page.locator("#paper");
    const expected = context.overrides.reduce(
      (text, [a, b]) => text.replaceAll(a, b),
      d.raw_text.replace("w poniedziałek o 06:00", "w sobotę o 19:30"),
    );
    assert.equal(await paper.textContent(), expected);
    assert.equal(await paper.locator("*").count(), 0);
    assert.doesNotMatch(
      await paper.getAttribute("class"),
      /hint|clue|anchor|evidence|highlight|solution/i,
    );
    const quote =
      k < 0
        ? expected.slice(0, 12)
        : d.hidden_evidence_anchors[k].exact_span_text;
    await paper.evaluate((e, q) => {
      const a = e.textContent.indexOf(q),
        r = document.createRange();
      if (a < 0) throw Error("Missing document text");
      r.setStart(e.firstChild, a);
      r.setEnd(e.firstChild, a + q.length);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      document.dispatchEvent(new Event("selectionchange"));
    }, quote);
    await page.fill("#label", label);
    await action("mark");
    const b = s.board.evidenceBlocks.at(-1);
    assert.equal(b.quote, quote);
    assert.equal(b.playerLabel, label);
    return b.id;
  };
  const request = async (code, blocks) => {
    await tab(5);
    const inst = s.institutions.find((x) =>
      x.actions.some((a) => a.id === code),
    );
    await choose("inst", inst.id);
    await choose("act", code);
    await page.fill("#target", current().locations.at(-1).name);
    for (const bid of blocks)
      await page.check('[name=evidence][value="' + bid + '"]');
    if (inst.warning) {
      await click("request");
      assert.ok((await page.innerText("#modal")).includes(inst.warning));
      await action("ack");
    } else await action("request");
    assert.equal(s.institutions.find((x) => x.id === inst.id).warning, null);
    assert.ok(s.pendingActions.length > 0);
    await ready();
  };
  const begin = async (j) => {
    await tab(6);
    await action("talk:" + j);
  };
  const show = async (bid) => {
    await choose("show", bid);
    return (await action("present")).result.reaction;
  };
  const submit = async (a, b, d, grade, wrong = false) => {
    await tab(7);
    await page.fill("#person", context.people[index][wrong ? 1 : 0]);
    await page.fill(
      "#charge",
      context.charges[index].find((x) => /^\d+$/.test(x)) + " KK",
    );
    await choose("act2", a);
    await choose("act3", b);
    if (d) await choose("act4", d);
    await action("submit");
    assert.equal(current().result.grade, grade);
    await page.locator("#decision").filter({ hasText: grade }).waitFor();
    if (grade !== "WEAK_CASE_PUSHBACK") {
      assert.equal(await page.locator(".balance").count(), 5);
      assert.deepEqual(await page.locator(".balance h3").allTextContents(), [
        "Fakty",
        "Odpowiedzialność",
        "Bezpieczeństwo",
        "Szkody",
        "Zobowiązania",
      ]);
    }
  };
  return {
    page,
    readResponses: () => Promise.all(pending),
    action,
    click,
    tab,
    choose,
    visit,
    mark,
    request,
    begin,
    show,
    submit,
    current,
    state: () => s,
    ready,
    module,
  };
}
import { registerCases } from "../../server-data/acceptance.mjs";
registerCases({ test, play, assert, context, hour });
test("03 / rzeczywista mysz, nitka i odświeżenie przeglądarki", async (t) => {
  const g = await play(t, 0);
  await g.tab(1);
  const p = g.page;
  const rect = await p.locator("#paper").evaluate((el) => {
    const r = document.createRange();
    r.setStart(el.firstChild, 0);
    r.setEnd(el.firstChild, 11);
    const { x, y, width, height } = r.getBoundingClientRect();
    return { x, y: y + height / 2, width };
  });
  await p.mouse.move(rect.x + 1, rect.y);
  await p.mouse.down();
  await p.mouse.move(rect.x + rect.width - 1, rect.y, { steps: 10 });
  await p.mouse.up();
  const selected = await p.evaluate(() => getSelection().toString());
  assert.equal(selected.length, 11);
  await p.fill("#label", "Pierwsza linia");
  await g.action("mark");
  await g.action("pin");
  await g.tab(2);
  assert.equal(g.state().board.evidenceBlocks[0].quote, selected);
  await g.choose("to", g.state().board.evidenceBlocks[0].id);
  await p.fill("#link", "Moja hipoteza");
  await g.action("link");
  await g.readResponses();
  await p.reload();
  await g.tab(2);
  assert.match(await p.innerText("main"), /Moja hipoteza/);
  assert.equal(await p.locator(".grid svg line").count(), 1);
});
test("Biuro, mapa bez sieci, notatnik i układ dotykowy", async (t) => {
  const g = await play(t, 0),
    p = g.page;
  const desk = async (page) =>
    p.locator('.hot[data-do="page:' + page + '"]').click();
  assert.equal(await p.locator(".hot").count(), 7);
  await desk(9);
  await p.fill("#notes", "Wpis kontrolny");
  await g.action("notes");
  await p.keyboard.press("Escape");
  await desk(3);
  await p
    .locator("#atlas .leaflet-overlay-pane path")
    .first()
    .waitFor({ state: "attached" });
  assert.equal(
    await p.locator("#atlas .leaflet-overlay-pane path").count(),
    57,
  );
  await p.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  await p.click("#streets");
  await p.getByText("Brak kafli", { exact: false }).first().waitFor();
  await p.locator("#atlas .pin:not(.chosen)").first().click();
  const placeName = await p.locator("#atlas .chosen").getAttribute("title");
  assert.ok(
    (await p.locator("#dest option:checked").innerText()).startsWith(placeName),
  );
  await g.click("places");
  await p.waitForFunction(
    () => document.querySelectorAll("#dest option").length >= 52,
  );
  await g.readResponses();
  await p.reload();
  await desk(9);
  assert.equal(await p.inputValue("#notes"), "Wpis kontrolny");
  await p.setViewportSize({ width: 390, height: 844 });
  for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    await p.locator('nav [data-do="page:' + n + '"]').click();
    await p.locator('main[data-page="' + n + '"]').waitFor();
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    if (n)
      assert.ok(
        await p
          .locator(".surface")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        "page " + n,
      );
  }
});

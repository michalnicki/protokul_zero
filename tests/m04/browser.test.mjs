import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { setup, safe } from "./common.mjs";
import {
  tutorial,
  road,
  catalog,
  config,
  context,
  hour,
} from "../../backend/m04/world.mjs";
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
    const path = new URL(r.url()).pathname;
    if (/^\/api\/places\/[\w-]+\/photo$/.test(path) && r.ok()) {
      try {
        if (r.status() !== 204) {
          assert.equal(r.status(), 200);
          assert.match(r.headers()["content-type"], /^image\/(jpeg|png|webp)$/);
          assert.ok(Number(r.headers()["content-length"]) > 0);
          safe(
            JSON.parse(
              decodeURIComponent(r.headers()["x-photo-credit"] || "{}"),
            ),
          );
        }
      } catch (e) {
        errors.push(e.message);
      }
    } else if (path.startsWith("/api/"))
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
  const module = index ? road : tutorial,
    id = module.case_id;
  const click = (op) =>
    page
      .locator('[data-do="' + op + '"]')
      .first()
      .click();
  const tab = async (i) => {
    if ([2, 9].includes(i)) {
      if (!(await page.locator(".room").count())) await action("room:BIURO");
      return page.locator('.hot[data-do="page:' + i + '"]').click();
    }
    if (i === 6) {
      await action("room:SALA");
      return click("page:6");
    }
    if (i === 5) {
      if (await page.locator('[data-do="page:5"]').count())
        return click("page:5");
      return click("site:" + current().institutions.find((i) => i.present).id);
    }
    const nav = page.locator('nav [data-do="page:' + i + '"]');
    if (
      i !== 6 &&
      !(await nav.isVisible()) &&
      (await page.locator("nav .collapse").isVisible())
    )
      await click("menu");
    return click("page:" + i);
  };
  const choose = (key, value) => page.selectOption("#" + key, value);
  async function action(op) {
    const response = page
      .waitForResponse(
        (r) => r.request().method() === "POST" && r.url().includes("/api/"),
      )
      .catch(() => {
        throw Error("Brak odpowiedzi na " + op.split(":")[0]);
      });
    const [r] = await Promise.all([
        response,
        op[0] === "#" ? page.click(op) : click(op),
      ]),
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
  const lookup = async (item) => {
    for (const trigger of item.unlock_condition?.split(" OR ") || []) {
      if (!trigger.startsWith("intranet_queried:")) continue;
      const key = trigger.split(":")[1];
      const record = module.intranet_records.find((x) =>
        x.query_keys.includes(key),
      );
      if (!record) continue;
      await tab(4);
      await choose("db", record.db);
      await page.fill("#query", key);
      await action("search");
      return;
    }
  };
  const visit = async (n, op) => {
    if (current().locations.length <= n) {
      for (const slot of module.slot_requirements.slice(0, n + 1))
        await lookup(slot);
    }
    await tab(3);
    await choose("dest", current().locations[n].poi_id);
    await action("field:" + op);
    assert.equal(s.position, "FIELD:" + current().locations[n].poi_id);
  };
  const mark = async (n, k, label) => {
    const d = module.documents[n];
    await tab(1);
    await choose("doc", d.doc_id);
    const paper = page.locator("#paper");
    const edit = (text) =>
      (config.useRealPoiNames ? [] : context.overrides).reduce(
        (v, [from, to]) => v.replaceAll(from, to),
        text,
      );
    const expected = edit(d.raw_text);
    assert.equal(await paper.textContent(), expected);
    assert.equal(await paper.locator("*").count(), 0);
    assert.doesNotMatch(
      await paper.getAttribute("class"),
      /hint|clue|anchor|evidence|highlight|solution/i,
    );
    const quote =
      k < 0
        ? expected.slice(0, 12)
        : edit(d.hidden_evidence_anchors[k].exact_span_text);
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
  const arrive = async (id) => {
    await tab(3);
    await choose("inst", id);
    const here = () => current().institutions.find((i) => i.id === id);
    if (!here().present) {
      await action("travel");
      assert.equal(s.currentLocation.poi_id, here().site);
    }
    assert.ok(here().present);
    return here();
  };
  const request = async (code, blocks) => {
    const id =
      module.custom_institution_actions?.find((x) => x.action_id === code)
        ?.institution_id ||
      catalog.institutions.find((x) =>
        x.actions.some((a) => a.action_id === code),
      )?.id ||
      "INST_PROKURATURA";
    const inst = await arrive(id);
    await tab(5);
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
  const begin = async (j, formal = false) => {
    const interview = module.interviews[j];
    if (!current().people.some((x) => x.index === j)) await lookup(interview);
    if (!current().people.some((x) => x.index === j)) {
      const field = interview.unlock_condition
        .split(" OR ")
        .find((x) => x.startsWith("field_action:"));
      assert.ok(field);
      const [, slot, op] = field.split(":");
      const at = module.slot_requirements.findIndex((x) => x.slot_key === slot);
      await lookup(module.slot_requirements[at]);
      await visit(at, op);
    }
    if (!formal) {
      const who = current().people.find((x) => x.index === j);
      if (!who.local) {
        await tab(3);
        await choose(
          "dest",
          current().locations.find((p) => p.name === who.site).poi_id,
        );
        await action("field:travel");
      } else await tab(0);
      return action("talk:" + j);
    }
    if (s.position.startsWith("FIELD:")) await action("return");
    if (!current().people.find((x) => x.index === j).present) {
      await action("room:BIURO");
      await click("phone");
      await action("summon:" + j);
      await click("cancel");
      await ready();
    }
    await tab(6);
    await action("talk:" + j);
  };
  const show = async (bid) => {
    const tile = page.locator('[data-material="' + bid + '"]');
    await tile.click();
    assert.equal(await page.inputValue("#show"), bid);
    const alternate = await page
      .locator("#show option")
      .evaluateAll(
        (nodes, bid) => nodes.find((x) => x.value !== bid)?.value,
        bid,
      );
    assert.ok(alternate);
    await choose("show", alternate);
    assert.equal(await tile.getAttribute("aria-pressed"), "false");
    assert.equal(
      await page
        .locator("[data-material][aria-pressed=true]")
        .getAttribute("data-material"),
      alternate,
    );
    await choose("show", bid);
    assert.equal(await tile.getAttribute("aria-pressed"), "true");
    assert.ok(await page.locator(".dialogue .heard").count());
    return (await action("present")).result.reaction;
  };
  const submit = async (a, b, d, grade, wrong = false) => {
    await arrive("INST_PROKURATURA");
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
  const card = p.locator(".grid article").first(),
    line = p.locator(".grid line");
  const rect1 = await card.boundingBox(),
    x = await line.getAttribute("x1");
  await p.mouse.move(rect1.x + 15, rect1.y + 14);
  await p.mouse.down();
  await p.mouse.move(rect1.x + 72, rect1.y + 76, { steps: 6 });
  const moved = await line.getAttribute("x1");
  assert.notEqual(moved, x);
  const saved = p.waitForResponse((r) => r.url().endsWith("/board/move"));
  await p.mouse.up();
  assert.ok((await saved).ok());
  await g.readResponses();
  await p.reload();
  await p.locator("header b").waitFor();
  await g.tab(2);
  assert.equal(await line.getAttribute("x1"), moved);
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
  await g.click("places");
  const pins = p.locator("#atlas .pin:not(.chosen)");
  await pins.first().waitFor();
  const target = await pins.evaluateAll((nodes) =>
    nodes.findIndex((n) => {
      const r = n.getBoundingClientRect();
      return (
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === n
      );
    }),
  );
  assert.ok(target >= 0);
  await pins.nth(target).click();
  const placeName = await p.locator("#atlas .chosen").getAttribute("title");
  assert.ok(
    (await p.locator("#dest option:checked").innerText()).startsWith(placeName),
  );
  // The previous search may already have populated every option. Wait for
  // the new response before reload discards its body in Chromium.
  const refreshed = p.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/places",
  );
  await g.click("places");
  assert.ok((await refreshed).ok());
  await p.waitForFunction(
    () => document.querySelectorAll("#dest option").length >= 52,
  );
  await g.readResponses();
  await p.reload();
  await desk(9);
  assert.equal(await p.inputValue("#notes"), "Wpis kontrolny");
  await p.setViewportSize({ width: 390, height: 844 });
  for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    if (n === 5) {
      await g.tab(3);
      await g.choose("inst", "INST_PATROLE");
    }
    await g.tab(n);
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
test("PC • wybór profilu i zmiana sprawy w piaskownicy", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  t.after(() => page.close());
  const { url } = await setup(t);
  page.setDefaultTimeout(5000);
  await page.goto(url);
  await page.click("#sandbox");
  const card = page.locator(".officer").nth(2);
  assert.equal(await page.locator(".officer").count(), 8);
  await card.click();
  const id = await card.getAttribute("data-profile");
  const response = page.waitForResponse((r) =>
    r.url().endsWith("/api/campaigns"),
  );
  await page.click("#confirm-officer");
  const data = await (await response).json();
  safe(data);
  assert.equal(data.state.profileId, id);
  await page.waitForSelector("#case");
  await page.click("#case");
  assert.equal(await page.locator(".file-tab").count(), 4);
  const selected = data.state.cases[2];
  if (!(await page.locator(".file-tab").count())) await page.click("#case");
  {
    const focus = page.waitForResponse((r) => r.url().endsWith("/focus"));
    await page.click('[data-do="case:' + selected.id + '"]');
    await focus;
  }
  await page.click("main [data-do='page:1']");
  assert.equal(
    await page.locator("#paper").textContent(),
    selected.documents[0].text,
  );
  assert.equal(
    await page
      .locator("#paper")
      .evaluate(
        (x) => x.childNodes.length === 1 && x.firstChild.nodeType === 3,
      ),
    true,
  );
  await page.reload();
  await page.waitForSelector("#case");
  if (!(await page.locator(".file-tab").count())) await page.click("#case");
  {
    const focus = page.waitForResponse((r) => r.url().endsWith("/focus"));
    await page.click('[data-do="case:' + selected.id + '"]');
    await focus;
  }
  await page.click("main [data-do='page:1']");
  assert.equal(
    await page.locator("#paper").textContent(),
    selected.documents[0].text,
  );
});

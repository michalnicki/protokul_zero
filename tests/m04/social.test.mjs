import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { setup, safe } from "./common.mjs";
import { createSocial } from "../../backend/m04/social.mjs";
import { dir, fresh, templates } from "../../backend/m04/world.mjs";

const data = JSON.parse(
  fs.readFileSync(dir + "15_portal_spolecznosciowy_trojmiasto.json", "utf8"),
);
const read = (social, s, q = {}, id = null) =>
  social.read(s, id, new URLSearchParams(q));
test("Portal • katalog, wyszukiwanie i brak manifestu", () => {
  const social = createSocial(
    dir,
    undefined,
    path.join(dir, "absent", "manifest.json"),
  );
  const s = fresh({});
  const first = read(social, s);
  assert.equal(first.profileCount, 220);
  assert.equal(data.posts.length, 426);
  assert.equal(first.posts.length, 25);
  const all = [];
  for (let page = 1; page <= Math.ceil(first.total / 100); page++) {
    const result = read(social, s, { limit: 100, page });
    safe(result);
    all.push(...result.posts);
  }
  assert.equal(new Set(all.map((x) => x.id)).size, first.total);
  assert.ok(
    all.every((x, i) => !i || Date.parse(x.at) <= Date.parse(all[i - 1].at)),
  );
  for (const p of data.posts) {
    const publicPost = all.find((x) => x.id === p.id);
    assert.ok(publicPost);
    assert.ok(
      p.image ? publicPost.photo_url === "/" + p.image : !publicPost.photo_url,
    );
    assert.ok(!publicPost.credit);
  }
  assert.equal(
    social.decorate({ poi_id: data.posts.find((p) => p.poi_id).poi_id }).photo,
    null,
  );
  const noFiles = createSocial(dir, path.join(dir, "absent", "assets"));
  const offline = read(noFiles, s, { limit: 100 });
  assert.ok(offline.posts.every((x) => !x.photo_url && !x.author.avatar_url));
  // Read names only from the installed pack, never embed them in public tests.
  for (const a of data.profiles) {
    const profile = read(social, s, {}, a.id);
    assert.ok(
      profile.profile.bio === a.bio && profile.profile.handle === a.handle,
    );
    assert.equal(profile.total, all.filter((x) => x.author.id === a.id).length);
    if (!profile.total) continue;
    const hit = read(social, s, { q: a.name, limit: 100 });
    assert.ok(hit.posts.some((p) => p.author.id === a.id));
    for (const word of a.name.split(/\s+/).filter((w) => w.length >= 8)) {
      const partial = read(social, s, { q: word, limit: 100 });
      assert.ok(partial.posts.some((x) => x.author.id === a.id));
    }
  }
  const sample = all.find((x) => x.tags.length && x.city && x.district);
  const matches = read(social, s, {
    city: sample.city,
    district: sample.district,
    group: sample.group.id,
    tag: sample.tags[0],
  });
  assert.ok(
    matches.posts.length > 0 &&
      matches.posts.every(
        (x) =>
          x.city === sample.city &&
          x.district === sample.district &&
          x.group.id === sample.group.id &&
          x.tags.includes(sample.tags[0]),
      ),
  );
});

test("Portal • materiały ograniczone do zdarzeń kampanii na wszystkich ścieżkach", () => {
  const social = createSocial();
  const s = fresh({});
  const initial = s.cases[0];
  const activated = {
    ...s,
    cases: templates.map((t) => ({
      ...initial,
      id: t.case_id,
      flags: {},
      history: [],
    })),
  };
  social.record(activated);
  const opening = read(social, activated, { limit: 100 });
  const reactions = Object.values(data.case_reactive_posts).flat();
  assert.equal(
    opening.total - data.posts.length,
    reactions.filter((p) => ["on_open", "on_start"].includes(p.trigger)).length,
  );
  for (const c of activated.cases) {
    c.closed = true;
    c.result = { grade: "STRONG_INDICTMENT" };
    c.flags.leaked_to_press_before_seizure = true;
  }
  social.record(activated);
  const full = read(social, activated, { limit: 100 });
  assert.equal(full.total - data.posts.length, reactions.length);
  assert.ok(!JSON.stringify(full).includes('"trigger":'));
  const visible = read(social, s, { limit: 100 });
  const hidden = full.posts.filter(
    (p) => p.id.startsWith("R_") && !visible.posts.some((x) => x.id === p.id),
  );
  assert.ok(hidden.length);
  for (const x of hidden) {
    assert.ok(
      !read(social, s, { q: x.content.slice(0, 100) }).posts.some(
        (y) => y.id === x.id,
      ),
    );
    assert.ok(
      !read(social, s, { limit: 100 }, x.author.id).posts.some(
        (y) => y.id === x.id,
      ),
    );
    assert.throws(() => social.save(s, { caseId: initial.id, postId: x.id }));
  }
  assert.throws(() =>
    social.save(activated, { caseId: initial.id, postId: full.posts[0].id }),
  );
});

test("Portal • API, pliki, zapis zespołowy, zakreślacz i prezentacja", async (t) => {
  const { api, url, connect } = await setup(t);
  const p = await api("campaigns", {});
  const caseId = p.state.cases[0].id;
  const q = await api("campaigns/" + p.state.campaignId + "/join", {});
  const client = await connect(q);
  await api("social/feed", null, undefined, 400);
  await api("social/feed?page=0", null, p, 400);
  await api("social/profile/unknown", null, p, 400);
  const feed = await api("social/feed?limit=100", null, p);
  const x = feed.posts.find((x) => x.comments.length && x.photo_url);
  assert.ok(x);
  const profile = await api("social/profile/" + x.author.id, null, p);
  assert.ok(
    profile.profile.id === x.author.id &&
      profile.posts.every((y) => y.author.id === x.author.id),
  );
  const { places } = await api("places", null, p);
  const files = new Set(
    [
      ...places.map((x) => x.photo?.url),
      ...feed.posts.flatMap((x) => [x.author.avatar_url, x.photo_url]),
    ].filter(Boolean),
  );
  for (const file of files) {
    const response = await fetch(url + file);
    assert.ok(
      response.ok && response.headers.get("content-type").startsWith("image/"),
    );
    assert.ok((await response.arrayBuffer()).byteLength > 1024);
  }
  assert.equal(
    (await fetch(url + "/server-data/places_photos_manifest.json")).status,
    404,
  );
  await api("social/save-evidence", { caseId, postId: "absent" }, p, 400);
  const payload = { caseId, postId: x.id, content: "UNTRUSTED_PAYLOAD" };
  const { result } = await api("social/save-evidence", payload, p);
  const docId = "PORTAL_" + x.id;
  assert.ok(result.created && result.docId === docId);
  const again = await api("social/save-evidence", payload, q);
  assert.equal(again.result.created, false);
  const docs = again.state.cases[0].documents.filter((x) => x.id === docId);
  assert.equal(docs.length, 1);
  const text = docs[0].text;
  assert.ok(docs[0].photo?.url === x.photo_url);
  assert.ok(
    text.includes(x.content) &&
      text.includes(x.comments[0].text) &&
      !text.includes(payload.content),
  );
  const startOffset = text.indexOf(x.content);
  const quote = x.content.slice(0, 20);
  const saved = await api(
    "board/evidence-blocks",
    {
      caseId,
      docId,
      startOffset,
      endOffset: startOffset + quote.length,
      quote,
      playerLabel: "Portal",
    },
    p,
  );
  assert.ok(
    saved.state.board.evidenceBlocks.some(
      (b) => b.docId === docId && b.quote === quote,
    ),
  );
  const { state } = await api("interviews/start", { caseId, index: 0 }, p);
  await api(
    "interviews/" + state.interview.id + "/present",
    { caseId, docId },
    p,
  );
  assert.ok(
    client.frames.some((f) => f.cases[0].documents.some((x) => x.id === docId)),
  );
});

test("Portal • telefon, profil, komentarze, zdjęcie, mapa i otwarcie w Aktach", async (t) => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-gpu"],
  });
  t.after(() => browser.close());
  const { url } = await setup(t);
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(5000);
  let errors = 0;
  page.on("pageerror", () => errors++);
  await page.goto(url);
  await page.click("#tutorial");
  await page.click('.hot[data-do="page:8"]');
  const cards = page.locator("#social .feed article");
  await cards.nth(24).waitFor();
  await page.click(".feed [data-more]");
  await cards.nth(49).waitFor();
  assert.equal(await cards.count(), 50);
  await cards.nth(6).locator(":scope > .byline").click();
  await page.waitForSelector(".profile-view .bio .byline");
  await page.click("[data-home]");
  assert.equal(await cards.count(), 50);
  await page.click(".facets summary");
  await page.selectOption("#social [name=city]", { index: 1 });
  await page.waitForSelector(".facet-grid select[name=city] option[selected]", {
    state: "attached",
  });
  await page.click("[data-clear]");
  await page.waitForSelector('.feed [data-more][data-more="2"]:enabled');
  const example = data.posts.find((x) => x.image && x.comments.length);
  const search = page.locator("#social input");
  await search.fill(data.profiles.find((a) => a.id === example.author_id).name);
  await search.press("Enter");
  await page.waitForSelector(".people button");
  const article = cards
    .filter({ has: page.locator(".local-photo") })
    .filter({ has: page.locator("summary") })
    .first();
  await article.locator("summary").click();
  await article.locator(".responses .byline").first().waitFor();
  await article.locator(".local-photo button").click();
  await page.waitForFunction(
    () => document.querySelector(".photo-view img")?.naturalWidth > 0,
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector(".photo-view", { state: "detached" });
  for (const [width, height] of [
    [1440, 940],
    [1280, 720],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(
      await page
        .locator(".surface")
        .evaluate((x) => x.scrollWidth <= x.clientWidth + 1),
    );
  }
  await page.setViewportSize({ width: 1440, height: 940 });
  await article.locator(".capture").click();
  await article.locator(".saved").click();
  await page.waitForSelector("#paper");
  await page.waitForFunction(
    () => document.querySelector(".docs .local-photo img")?.naturalWidth > 0,
  );
  assert.ok((await page.inputValue("#doc")).startsWith("PORTAL_"));
  assert.ok(
    await page
      .locator("#paper")
      .evaluate(
        (x) => x.childNodes.length === 1 && x.firstChild.nodeType === 3,
      ),
  );
  const response = page.waitForResponse((r) => r.url().endsWith("/api/places"));
  await page.click('nav [data-do="page:3"]');
  const { places } = await (await response).json();
  await page.click('[data-do="places"]');
  await page.waitForFunction(
    (n) => document.querySelector("#dest")?.options.length === n,
    places.length,
  );
  for (const picture of [true, false]) {
    const place = places.find((x) => !!x.photo === picture);
    if (
      !place &&
      picture &&
      !fs.existsSync(dir + "places_photos_manifest.json")
    )
      continue;
    assert.ok(place);
    await page.selectOption("#dest", place.poi_id);
    if (picture)
      await page.waitForFunction(
        () =>
          document.querySelector(".travel figcaption") &&
          document.querySelector(".travel img")?.naturalWidth > 0,
      );
    else assert.equal(await page.locator(".travel figure").count(), 0);
  }
  assert.equal(errors, 0);
});

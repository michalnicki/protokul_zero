import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { setup, safe } from "./common.mjs";
import { fresh, dir, place, iso } from "../../backend/m04/world.mjs";
import {
  createCameras,
  parseTV,
  parseTristar,
} from "../../backend/m04/cameras.mjs";
import { createPhotos } from "../../backend/m04/places_photos.mjs";
import { hits, watch, saveHit } from "../../backend/m04/anpr.mjs";
import {
  recording,
  detectMedia,
  preserve,
  saveFrame,
} from "../../backend/m04/dvr.mjs";

const jpg = Buffer.from("ffd8ffe000104a464946000101000000ffd9", "hex");
const geo = {
  cameras: [
    {
      id: 12,
      name: "A",
      location: { type: "Point", coordinates: [18.5, 54.5] },
    },
  ],
};
function temporary(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "m04-media-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
}
test("TRISTAR • pozycja, dwa etapy, najnowsza klatka, wygasanie i brak sygnału", async () => {
  const [camera] = parseTristar(geo);
  assert.deepEqual([camera.lat, camera.lng], [54.5, 18.5]);
  const log = [];
  let clock = 0,
    empty = false;
  const service = createCameras({
    clock: () => clock,
    auth: {},
    request: async (url) => {
      log.push(url);
      if (url.endsWith("/cameras")) return Response.json(geo);
      if (url.endsWith("?cameraId=12"))
        return Response.json(
          empty
            ? []
            : [
                {
                  cameraId: 12,
                  imageUrl: "/ri/camera/images/2",
                  insertTime: "2025-01-03",
                },
                {
                  cameraId: 12,
                  imageUrl: "/ri/camera/images/1",
                  insertTime: "2025-01-01",
                },
                {
                  cameraId: 12,
                  imageUrl: "//example.org/file",
                  insertTime: "2025-01-05",
                },
              ],
        );
      return new Response(jpg);
    },
  });
  const list = await service.list(
    new URLSearchParams({ city: "Gdynia", source: "tristar" }),
  );
  assert.equal(list.cameras.length, 1);
  assert.equal((await service.frame("12")).type, "image/jpeg");
  assert.equal(log.at(-1), "https://api.zdiz.gdynia.pl/ri/camera/images/2");
  await service.frame("12");
  assert.equal(log.length, 3);
  clock = 61000;
  empty = true;
  assert.equal(await service.frame("12"), null);
  assert.equal(log.length, 4);
  assert.equal(await service.frame("13"), null);
  clock = 901000;
  await service.frame("12");
  assert.equal(log.length, 6);
});
test("TV • tylko kamery, rezerwa, CSP i opcjonalne Windy", async (t) => {
  const parsed = parseTV(
    '<a href="/tv/Kamera-online,v,4134"></a><a href="/tv/news,v,999"></a>',
  );
  assert.equal(parsed.length, 1);
  assert.equal(
    parsed[0].embedUrl,
    "https://www.gdansk.pl/tv/embed-player,4134",
  );
  assert.deepEqual(
    parseTV("").map((c) => c.id),
    ["4136", "3921", "3243", "3269", "3294"],
  );
  let calls = 0;
  const provider = {
    auth: {},
    request: async () => {
      calls++;
      throw Error();
    },
  };
  const q = new URLSearchParams({ source: "windy" });
  assert.equal((await createCameras(provider).list(q)).cameras.length, 0);
  assert.equal(calls, 0);
  const windy = createCameras({
    auth: { windy: "not-a-real-key" },
    request: async (u, opts) => {
      assert.equal(opts.headers["x-windy-api-key"], "not-a-real-key");
      return Response.json({
        webcams: [
          {
            webcamId: 1,
            location: { latitude: 54, longitude: 18 },
            player: { live: "https://webcams.windy.com/webcams/public/1" },
          },
        ],
      });
    },
  });
  const result = await windy.list(q);
  assert.equal(result.cameras.length, 1);
  assert.ok(!JSON.stringify(result).includes("not-a-real-key"));
  const { url, api } = await setup(t);
  const policy = (await fetch(url)).headers.get("content-security-policy");
  assert.match(
    policy,
    /frame-src 'self' https:\/\/www\.gdansk\.pl https:\/\/webcams\.windy\.com(?:;|$)/,
  );
  assert.ok(!policy.includes("script-src"));
  const p = await api("campaigns", {});
  const fallback = await api("cameras/public?source=gdansk", null, p);
  assert.equal(fallback.cameras.length, 5);
});
test("POI • bez kluczy, Google tylko do podglądu, najbliższa Mapillary oraz odczyt lokalny", async (t) => {
  const root = temporary(t),
    p = { poi_id: "TEST", coords: { lat: 54.4, lng: 18.5 } };
  let calls = 0;
  const opts = {
    root,
    auth: {},
    manifest: {},
    request: async (u) => {
      calls++;
      if (u.startsWith("https://maps.googleapis.com/"))
        return new Response(jpg);
      if (u.startsWith("https://graph.mapillary.com/"))
        return Response.json({
          data: [0.002, 0.0006, 0.0001].map((dx, i) => ({
            id: String(i),
            geometry: { coordinates: [18.5 + dx, 54.4] },
            thumb_1024_url: "https://images.mapillary.com/" + i,
          })),
        });
      assert.equal(u, "https://images.mapillary.com/2");
      return new Response(jpg);
    },
  };
  assert.equal(await createPhotos(opts)(p), null);
  assert.equal(calls, 0);
  opts.auth.google = "dummy";
  assert.equal(
    (await createPhotos(opts)(p)).credit.author,
    "Google Street View",
  );
  assert.equal(fs.readdirSync(root).length, 0);
  opts.auth.mapillary = "dummy";
  assert.ok(
    (await createPhotos(opts)(p, true)).credit.source_url.endsWith("=2"),
  );
  assert.ok((await createPhotos(opts)(p)).credit.source_url.endsWith("=2"));
  assert.equal(calls, 3);
  const { api, url } = await setup(t, undefined, {
    root: temporary(t),
    auth: {},
    manifest: {},
  });
  const player = await api("campaigns", {});
  const id = player.state.cases[0].locations[0].poi_id;
  const r = await fetch(url + "/api/places/" + id + "/photo", {
    headers: {
      "X-Campaign-Id": player.state.campaignId,
      Authorization: "Bearer " + player.token,
    },
  });
  assert.equal(r.status, 204);
});
test("ANPR • ścisłe rozdzielenie spraw i wariantów, dopasowanie, usuwanie", () => {
  const s = fresh({}),
    c = s.cases[0];
  c.selectedSeedId = "B";
  const pack = ["A", "B"].map((seed_id) => ({
    case_id: c.id,
    seed_id,
    gates: [{ plate: "XYZ1234", minutes: -1, detail: seed_id }],
  }));
  pack.push({ case_id: "other", seed_id: "B", gates: pack[0].gates });
  watch(s, "xyZ*");
  watch(s, "XYZ*");
  const result = hits(s, c.id, pack);
  safe(result);
  assert.equal(result.watchlist.length, 1);
  assert.equal(result.hits.length, 1);
  assert.equal(result.hits[0].detail, "B");
  watch(s, "XYZ*", true);
  assert.equal(hits(s, null, pack).hits.length, 0);
  watch(s, "XYZ 1234");
  c.selectedSeedId = null;
  assert.equal(hits(s, null, pack).hits.length, 0);
  c.selectedSeedId = "B";
  c.closed = true;
  assert.equal(hits(s, null, pack).hits.length, 0);
  assert.throws(() => watch(s, "*"));
  assert.throws(() => saveHit(s, { caseId: c.id, hitId: result.hits[0].id }));
});
test("DVR • kolejność formatów, klatki numerycznie i kontrola dostępu", (t) => {
  const folder = temporary(t),
    sub = path.join(folder, "C");
  fs.mkdirSync(sub);
  const media = () => detectMedia("C", "P", folder);
  assert.equal(media().kind, "photo");
  for (const n of ["P_10.jpg", "P_2.jpg"])
    fs.writeFileSync(path.join(sub, n), jpg);
  assert.equal(path.basename(media().files[0]), "P_2.jpg");
  for (const n of ["P.webm", "P.mp4"]) {
    fs.writeFileSync(path.join(sub, n), "test");
    assert.equal(path.basename(media().file), n);
  }
  const s = fresh({}),
    c = s.cases[0],
    poiId = c.slots[0].id;
  const record = () => recording(s, c.id, poiId, folder);
  assert.throws(record);
  c.flags.PROK_PRZESZUKANIE = true;
  preserve(s);
  const { info } = record();
  const offset = place(s, poiId).cctv.clock_drift_sec;
  assert.equal(
    Date.parse(info.stamp),
    Math.floor(Date.parse(c.start) / 60000) * 60000 -
      150 * 60000 +
      offset * 1000,
  );
  assert.ok(!JSON.stringify(info).includes("drift"));
  s.clock.isoNow = iso(Date.parse(s.clock.isoNow) + 90 * 86400000);
  assert.ok(record().info);
  assert.throws(() =>
    saveFrame(s, { caseId: c.id, poiId, second: info.duration }),
  );
  c.closed = true;
  assert.throws(record);
});
test("Monitoring • rzeczywista czynność terenowa, wspólne Akta, Zakreślacz, odrzucenie spreparowanych danych", async (t) => {
  const { api, url } = await setup(t),
    p = await api("campaigns", {}),
    c = p.state.cases[0];
  const caseId = c.id,
    poiId = c.locations[0].poi_id;
  const path = "dvr/recording?" + new URLSearchParams({ caseId, poiId });
  const route = "cameras/anpr/";
  const row = JSON.parse(fs.readFileSync(dir + "monitoring.json")).find(
    (x) => x.case_id === caseId,
  );
  const plate = row.gates[0].plate;
  await api(route + "watch", { plate }, p);
  const log = await api(route + "hits", null, p);
  assert.ok(log.hits.length);
  const hitId = log.hits[0].id;
  const saved = await api(
    route + "save-hit",
    { caseId, hitId, detail: "INJECTED" },
    p,
  );
  assert.ok(saved.result.docId === "ANPR_" + caseId + "_" + hitId);
  const del = await fetch(
    url + "/api/" + route + "watch/" + encodeURIComponent(plate),
    {
      method: "DELETE",
      headers: {
        Authorization: "Bearer " + p.token,
        "X-Campaign-Id": p.state.campaignId,
      },
    },
  );
  assert.equal(del.status, 200);
  await api(route + "save-hit", { caseId, hitId }, p, 400);
  await api("dvr/save-frame", { caseId, poiId, second: 0 }, p, 400);
  await api("field", { caseId, poiId, code: "camera" }, p);
  await api(path, null, p, 400);
  await api("campaigns/" + p.state.campaignId + "/ready", { ready: true }, p);
  const info = await api(path, null, p);
  const second = info.markers[0].second;
  const capture = await api(
    "dvr/save-frame",
    { caseId, poiId, second, detail: "INJECTED" },
    p,
  );
  assert.ok(
    capture.result.docId.startsWith("DVR_" + caseId + "_" + poiId + "_"),
  );
  assert.ok(
    !(await api("dvr/save-frame", { caseId, poiId, second }, p)).result.created,
  );
  const peer = await api("campaigns/" + p.state.campaignId + "/join", {});
  for (const docId of [saved.result.docId, capture.result.docId]) {
    const d = peer.state.cases[0].documents.find((x) => x.id === docId);
    assert.ok(d && !d.text.includes("INJECTED"));
    await api(
      "board/evidence-blocks",
      {
        caseId,
        docId,
        startOffset: 0,
        endOffset: 8,
        quote: d.text.slice(0, 8),
        playerLabel: "IR",
      },
      peer,
    );
  }
});

test("Monitoring • mapa, odbiornik offline, IR, sterowanie i odczyt dokumentu", async (t) => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-gpu"],
  });
  t.after(() => browser.close());
  const { url } = await setup(t, undefined, {
    auth: {},
    request: async (u) =>
      u.endsWith("/cameras")
        ? Response.json(geo)
        : u.includes("camera_image_data")
          ? Response.json([])
          : new Response('<a href="/tv/Kamera-online,v,4134"></a>'),
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(5000);
  let errors = 0;
  page.on("pageerror", () => errors++);
  await page.route("https://**/*", (route) => route.abort());
  await page.goto(url);
  await page.click("#tutorial");
  await page.click('.hot[data-do="page:3"]');
  await page.click('[data-do="field:camera"]');
  await page.waitForSelector("[role=status]:visible");
  await page.click('[data-do="ready"]');
  await page.check("#liveLayer");
  await page.locator("#atlas .city-camera").first().click();
  await page.waitForSelector(".signal");
  await page.selectOption("#sourceCam", "tristar");
  await page.waitForFunction(() =>
    document.querySelector(".signal")?.textContent.includes("OFFLINE"),
  );
  const track = JSON.parse(fs.readFileSync(dir + "monitoring.json")).find(
    (x) => x.case_id === fresh({}).cases[0].id,
  );
  await page.fill(".gates input", track.gates[0].plate.slice(0, 3) + "*");
  await page.press(".gates input", "Enter");
  await page.waitForSelector(".gate canvas");
  await page.click("[data-save-hit]");
  await page.waitForFunction(() =>
    document.querySelector("[data-save-hit]")?.textContent.includes("Otwórz"),
  );
  await page.click("[data-mode=archive]");
  await page.waitForSelector(".marks button");
  await page.locator(".marks button").first().click();
  await page.waitForFunction(
    () => document.querySelector(".motion")?.textContent.length > 0,
  );
  const start = Number(await page.inputValue(".track input"));
  await page.selectOption(".transport select", "16");
  await page.click("[data-play]");
  await page.waitForFunction(
    (n) => Number(document.querySelector(".track input")?.value) > n + 2,
    start,
  );
  await page.click("[data-play]");
  await page.click("[data-frame]");
  await page.click(".saved-frame");
  await page.waitForSelector("#paper");
  assert.equal(
    await page.locator("#paper").evaluate((x) => x.childNodes.length),
    1,
  );
  assert.ok((await page.inputValue("#doc")).startsWith("DVR_"));
  assert.equal(errors, 0);
});

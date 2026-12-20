import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { chromium } from "playwright";
import { createServer } from "../../backend/m04/server.mjs";
import { dir } from "../../backend/m04/world.mjs";
import { safe } from "./common.mjs";
async function fixture(t, accessPasscode = "") {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "m04-sessions-"));
  const folder = path.join(root, "sessions");
  let server, url;
  async function close() {
    if (!server?.listening) return;
    await new Promise((resolve) => server.close(resolve));
  }
  async function start() {
    await close();
    server = createServer(folder, {
      accessPasscode,
      auth: {},
      request: async () => {
        throw Error("Offline");
      },
    }).listen(0, "127.0.0.1");
    await once(server, "listening");
    url = "http://127.0.0.1:" + server.address().port;
  }
  await start();
  t.after(async () => {
    await close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  async function api(route, body, p, status = 200, headers = {}) {
    const res = await fetch(url + "/api/" + route, {
      headers: {
        "Content-Type": "application/json",
        ...(p
          ? { Authorization: "Bearer " + p.token, "X-Session-Id": p.sessionId }
          : {}),
        ...headers,
      },
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal(res.status, status);
    const j = await res.json();
    safe(j);
    return j;
  }
  async function socket(p) {
    const client = new WebSocket(
      url.replace("http", "ws") + "/ws?sessionId=" + p.sessionId,
    );
    await once(client, "open");
    const frames = [];
    client.onmessage = (e) => {
      const x = JSON.parse(e.data);
      safe(x);
      frames.push(x);
    };
    const first = once(client, "message");
    client.send(JSON.stringify({ token: p.token }));
    await first;
    return {
      frames,
      close: async () => {
        const closed = once(client, "close");
        client.close();
        await closed;
      },
    };
  }
  return {
    get url() {
      return url;
    },
    api,
    root,
    folder,
    start,
    close,
    socket,
  };
}
const solo = { mode: "solo", tutorialEnabled: true, label: "Jeden" };
const coop = { mode: "coop", sandbox: true, label: "Dwa", pin: "0147" };
test(
  "Sesje • osobne pokoje, zegary, ANPR, akta, licznik, WebSocket i restart",
  { timeout: 15000 },
  async (t) => {
    const h = await fixture(t),
      { api } = h;
    const [a, b] = await Promise.all([
      api("sessions", solo),
      api("sessions", coop),
    ]);
    assert.notEqual(a.sessionId, b.sessionId);
    assert.ok(a.state.cases.length !== b.state.cases.length);
    const ca = await h.socket(a),
      cb = await h.socket(b);
    const state = (p) => api("sessions/state", null, p);
    const log = (p) => api("cameras/anpr/hits", null, p);
    try {
      const c = a.state.cases[0],
        caseId = c.id,
        poiId = c.locations[0].poi_id;
      const row = JSON.parse(fs.readFileSync(dir + "monitoring.json")).find(
        (x) => x.case_id === caseId,
      );
      const size = cb.frames.length;
      await api("cameras/anpr/watch", { plate: row.gates[0].plate }, a);
      const hit = (await log(a)).hits[0];
      assert.ok(hit);
      await api("cameras/anpr/save-hit", { caseId, hitId: hit.id }, a);
      const post = (await api("social/feed", null, a)).posts[0];
      await api("social/save-evidence", { caseId, postId: post.id }, a);
      await api("field", { caseId, poiId, code: "camera" }, a);
      await api("sessions/ready", { ready: true }, a);
      const info = await api(
        "dvr/recording?" + new URLSearchParams({ caseId, poiId }),
        null,
        a,
      );
      const saved = await api(
        "dvr/save-frame",
        { caseId, poiId, second: info.markers[0].second },
        a,
      );
      const doc = saved.state.cases[0].documents.find(
        (d) => d.id === saved.result.docId,
      );
      await api(
        "board/evidence-blocks",
        {
          caseId,
          docId: doc.id,
          startOffset: 0,
          endOffset: 8,
          quote: doc.text.slice(0, 8),
          playerLabel: "IR",
        },
        a,
      );
      await api("social/mark-read", {}, a);
      assert.equal(cb.frames.length, size);
      await api("cameras/anpr/watch", { plate: "XX9999" }, b);
      // A warning can stop the skip before the requested six hours.
      let elapsed = 0;
      while (elapsed < 360) {
        const { state: updated } = await api(
          "sessions/ready",
          { ready: true, minutes: 360 - elapsed },
          b,
        );
        const minutes = Math.round(updated.session.currentHour * 60);
        assert.ok(minutes > elapsed && minutes <= 360);
        elapsed = minutes;
      }
      const sa = await state(a),
        sb = await state(b);
      assert.equal(sa.unread_social_count, 0);
      assert.ok(sb.unread_social_count > 0);
      assert.notEqual(sa.session.currentHour, sb.session.currentHour);
      assert.deepEqual((await log(b)).watchlist, ["XX9999"]);
      assert.ok(!(await log(a)).watchlist.includes("XX9999"));
      const files = (s) => s.cases.flatMap((x) => x.documents.map((d) => d.id));
      for (const prefix of ["PORTAL_", "DVR_", "ANPR_"]) {
        assert.ok(files(sa).some((d) => d.startsWith(prefix)));
        assert.ok(!files(sb).some((d) => d.startsWith(prefix)));
      }
      assert.ok(
        sa.board.evidenceBlocks.length > 0 && !sb.board.evidenceBlocks.length,
      );
      assert.ok(
        ca.frames.every((v) => v.sessionId === a.sessionId) &&
          cb.frames.every((v) => v.sessionId === b.sessionId),
      );
      await api("social/feed?sessionId=" + a.sessionId, null, b, 400);
      await api("sessions/" + a.sessionId + "/state", null, b, 400);
      await api("notes", { text: "test" }, { ...b, token: a.token }, 400);
      const byQuery = await api(
        "sessions/state?sessionId=" + a.sessionId,
        null,
        null,
        200,
        { Authorization: "Bearer " + a.token },
      );
      assert.equal(byQuery.sessionId, a.sessionId);
    } finally {
      await ca.close();
      await cb.close();
    }
    await h.close();
    const file = path.join(h.folder, a.sessionId + ".json");
    const snap = JSON.parse(fs.readFileSync(file));
    assert.equal(
      fs.readdirSync(h.folder).filter((f) => f.endsWith(".json")).length,
      2,
    );
    assert.ok(!fs.readdirSync(h.folder).some((f) => f.endsWith(".tmp")));
    fs.writeFileSync(file + ".tmp", "{");
    await h.start();
    const after = await state(a);
    assert.equal(after.clock.isoNow, snap.clock.isoNow);
    assert.equal(after.unread_social_count, 0);
    assert.ok(after.cases[0].documents.some((d) => d.id.startsWith("DVR_")));
    assert.equal(after.board.evidenceBlocks.length, 1);
    assert.ok((await log(a)).hits.length > 0);
    assert.equal((await state(b)).session.currentHour, 6);
    assert.ok((await state(b)).unread_social_count > 0);
  },
);
test("Sesje • PIN, zgodność starszego API, bramka i bezpieczny adres zaproszenia", async (t) => {
  const h = await fixture(t, "test-1234");
  for (const route of [
    "/",
    "/app.js",
    "/scenes.json",
    "/api/sessions",
    "/api/profiles",
    "/api/places/example/photo",
  ])
    assert.equal((await fetch(h.url + route)).status, 401);
  const proxy = {
    "X-Forwarded-Host": "test.example",
    "X-Forwarded-Proto": "https",
    Origin: "https://test.example",
  };
  await h.api("access", { passcode: "wrong" }, null, 401, proxy);
  const login = await fetch(h.url + "/api/access", {
    method: "POST",
    headers: { ...proxy, "Content-Type": "application/json" },
    body: JSON.stringify({ passcode: "test-1234" }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie");
  for (const flag of ["HttpOnly", "SameSite=Lax", "Secure"])
    assert.ok(cookie.includes(flag));
  const headers = { ...proxy, Cookie: cookie.split(";")[0] };
  const a = await h.api("sessions", coop, null, 200, headers);
  assert.equal(a.inviteUrl, "https://test.example/?session=" + a.sessionId);
  const id = a.sessionId;
  const file = fs.readFileSync(path.join(h.folder, id + ".json"), "utf8");
  assert.ok(!file.includes('"0147"'));
  const summary = (await h.api("sessions", null, null, 200, headers))
    .sessions[0];
  assert.deepEqual(Object.keys(summary).sort(), [
    "currentHour",
    "hasPin",
    "label",
    "lastActivity",
    "mode",
    "sessionId",
  ]);
  assert.equal(summary.hasPin, true);
  for (const prefix of ["campaigns", "sessions"])
    await h.api(
      prefix + "/" + id + "/join",
      { pin: "0123" },
      null,
      401,
      headers,
    );
  const peer = await h.api(
    "sessions/" + id + "/join",
    { pin: coop.pin },
    null,
    200,
    headers,
  );
  assert.notEqual(peer.token, a.token);
  assert.equal(peer.state.team.players.length, 2);
  const b = await h.api("sessions", solo, null, 200, headers);
  await h.api("campaigns/" + b.sessionId + "/join", {}, null, 403, headers);
  await h.api("sessions", null, null, 401, {
    ...headers,
    Cookie: headers.Cookie + "0",
  });
  await h.api("sessions", null, null, 400, {
    ...headers,
    Origin: "https://other.example",
  });
  await h.start();
  await h.api("sessions", null, null, 200, headers);
  await h.api("sessions/" + id + "/join", {}, null, 401, headers);
});
test(
  "Sesje • odizolowany SSE ma nagłówki transmisji i tylko własne rewizje",
  { timeout: 9000 },
  async (t) => {
    const h = await fixture(t),
      { api } = h;
    const a = await api("sessions", solo),
      b = await api("sessions", solo);
    const controller = new AbortController();
    try {
      const stream = await fetch(
        h.url + "/api/sessions/events?sessionId=" + a.sessionId,
        {
          headers: { Authorization: "Bearer " + a.token },
          signal: controller.signal,
        },
      );
      assert.equal(stream.status, 200);
      for (const [key, value] of Object.entries({
        "cache-control": "no-cache, no-transform",
        connection: "keep-alive",
        "x-accel-buffering": "no",
      }))
        assert.equal(stream.headers.get(key), value);
      const reader = stream.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let data = "";
      async function next() {
        while (!data.includes("\n\n")) data += (await reader.read()).value;
        const cut = data.indexOf("\n\n");
        const frame = JSON.parse(data.slice(6, cut));
        data = data.slice(cut + 2);
        safe(frame);
        return frame;
      }
      const first = await next();
      await api("notes", { text: "B" }, b);
      await api("notes", { text: "A" }, a);
      const changed = await next();
      assert.equal(first.sessionId, a.sessionId);
      assert.equal(changed.sessionId, a.sessionId);
      assert.equal(changed.notes, "A");
    } finally {
      controller.abort();
    }
  },
);
test("Sesje • migracja starych zapisów zachowuje oryginał i stary token", async (t) => {
  const h = await fixture(t),
    { api } = h;
  const a = await api("campaigns", {});
  await api("notes", { text: "test zapisu" }, a);
  await h.close();
  const name = a.sessionId + ".json",
    file = path.join(h.folder, name);
  const data = JSON.parse(fs.readFileSync(file));
  delete data.lobby;
  const old = path.join(h.root, "saves");
  fs.renameSync(h.folder, old);
  const original = path.join(old, name);
  fs.writeFileSync(original, JSON.stringify(data));
  const before = fs.readFileSync(original);
  await h.start();
  const list = (await api("sessions")).sessions;
  assert.equal(list.length, 1);
  assert.equal(list[0].sessionId, "LEGACY-MAIN");
  const s = await api("sessions/state", null, a);
  assert.equal(s.notes, "test zapisu");
  const p = await api("sessions/LEGACY-MAIN/join", {}, a);
  assert.equal(p.token, a.token);
  await api("notes", { text: "po migracji" }, p);
  await h.start();
  assert.equal((await api("sessions/state", null, p)).notes, "po migracji");
  assert.equal((await api("sessions")).sessions.length, 1);
  assert.ok(fs.readFileSync(original).equals(before));
});
test("Lobby • dwie karty, zaproszenie z PIN-em, przełączanie i F5", async (t) => {
  const h = await fixture(t);
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-gpu"],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1380, height: 840 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const a = await context.newPage(),
      b = await context.newPage();
    for (const p of [a, b]) {
      p.setDefaultTimeout(5000);
      await p.goto(h.url);
    }
    await a.click("#tutorial");
    await a.waitForSelector("#case");
    const first = a.url();
    await b.click("#coop");
    await b.fill("#session-label", "Test pokoju");
    await b.fill("#session-pin", "4720");
    await b.click("#confirm-officer");
    await b.waitForSelector("#case");
    const second = b.url();
    assert.notEqual(first, second);
    await b.click("[data-do=team]");
    await b.click("[data-do=invite]");
    assert.equal(
      await b.evaluate(() => navigator.clipboard.readText()),
      second,
    );
    await a.reload();
    await a.waitForSelector("#case");
    assert.equal(a.url(), first);
    await a.click("#case");
    assert.equal(await a.locator(".file-tab").count(), 1);
    const guest = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    guest.setDefaultTimeout(5000);
    await guest.goto(second);
    await guest.fill("#join-pin", "4720");
    await guest.click("#join");
    await guest.locator(".officer").nth(1).click();
    await guest.click("#confirm-officer");
    await guest.waitForSelector("#case");
    assert.equal(guest.url(), second);
    await b.waitForFunction(() =>
      document.querySelector(".team")?.textContent.includes("2/8"),
    );
    assert.equal(
      await guest.evaluate(() => document.body.scrollWidth <= innerWidth),
      true,
    );
    await b.click("[data-do=out]");
    await b.waitForSelector(".resume");
    await b
      .locator(".resume")
      .filter({ hasText: new URL(first).searchParams.get("session") })
      .click();
    await b.waitForSelector("#case");
    assert.equal(b.url(), first);
  } finally {
    await browser.close();
  }
});

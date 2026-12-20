import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import fs from "node:fs";
import { setup, safe } from "./common.mjs";
import { encode } from "../../backend/m04/server.mjs";
import {
  fresh,
  scale,
  profiles,
  now,
  spec,
  closeCase,
  sites,
  place,
  assignProfile,
} from "../../backend/m04/world.mjs";
import { command, view } from "../../backend/m04/engine.mjs";

test("M04.2 • prywatne pola odrzucane na każdej głębokości", () => {
  for (const name of [
    "truth_seeds",
    "seed_documents",
    "seed_interviews_overrides",
    "valid_culprit_aliases",
    "charge_keywords",
    "server_truth",
    "twist",
    "outcomes",
    "unlock_condition",
  ])
    assert.throws(() => encode({ nested: [{ [name]: 1 }] }));
});
test("M04.2 • wyścig o profil, pełna obsada, podróż i powrót", async (t) => {
  const { api, url, folder, connect } = await setup(t);
  const list = (await api("profiles")).profiles;
  assert.equal(list.length, 8);
  const owner = await api("campaigns", {
    sandbox: true,
    profileId: list[0].id,
  });
  const first = await connect(owner),
    id = owner.state.campaignId,
    join = "campaigns/" + id + "/join";
  const raced = await Promise.all(
    [0, 1].map(async () => {
      const r = await fetch(url + "/api/" + join, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: list[1].id }),
      });
      const body = await r.json();
      safe(body);
      return [r.status, body];
    }),
  );
  assert.deepEqual(raced.map((r) => r[0]).sort(), [200, 400]);
  const second = raced.find((r) => r[0] === 200)[1];
  const peers = [owner, second];
  for (const x of list.slice(2))
    peers.push(await api(join, { profileId: x.id }));
  assert.equal(new Set(peers.map((x) => x.state.profileId)).size, 8);
  for (const p of peers.slice(1)) await connect(p);
  const state = await api("campaigns/" + id + "/state", null, owner);
  const c = state.cases[0];
  const desk = c.institutions.find((i) => i.id === "INST_PROKURATURA");
  const task = {
    caseId: c.id,
    institutionId: desk.id,
    actionId: "-",
    blocks: [],
    ack: true,
  };
  const err = await api("institutions/request", task, owner, 400);
  assert.match(err.error, /placówki/);
  await api("field", { caseId: c.id, code: "quiet", poiId: desk.site }, owner);
  await api("institutions/request", task, owner, 400);
  for (const p of peers) await api("campaigns/" + id + "/ready", {}, p);
  const next = await api("campaigns/" + id + "/state", null, owner);
  const local = next.cases[0].institutions.find((i) => i.id === desk.id);
  assert.ok(local.present && local.actions.length > 0);
  await api(
    "institutions/request",
    { ...task, actionId: local.actions[0].id },
    second,
    400,
  );
  const before = JSON.parse(fs.readFileSync(folder + "/" + id + ".json"));
  const stopped = once(first.socket, "close");
  first.socket.close();
  await stopped;
  const restarted = await setup(t, folder);
  const socket = await restarted.connect(owner);
  const after = socket.frames.at(-1);
  assert.equal(after.playerId, state.playerId);
  assert.equal(after.profileId, state.profileId);
  assert.deepEqual(
    after.cases.map((c) => c.documents),
    next.cases.map((c) => c.documents),
  );
  const saved = JSON.parse(fs.readFileSync(folder + "/" + id + ".json"));
  assert.deepEqual(
    saved.cases.map((c) => c.selectedSeedId),
    before.cases.map((c) => c.selectedSeedId),
  );
  assert.equal(after.team.players[0].location, desk.site);
});
test("M04.2 • limity, kolizje, osobne terminy i ponowna obsada", () => {
  for (let seed = 1; seed <= 24; seed++) {
    const s = fresh({ sandbox: true, rngSeed: seed });
    const p = { id: "test", online: true, location: "ANC_GDA_WRZ_HQ" };
    s.team.players.push(p);
    scale(s);
    const open = () => s.cases.filter((c) => !c.closed);
    const checkPool = () => {
      assert.equal(open().filter((c) => c.tier === "MAIN").length, 2);
      assert.equal(open().filter((c) => c.tier !== "MAIN").length, 2);
      const tags = open().flatMap((c) => spec(c).collision_tags);
      assert.equal(tags.length, new Set(tags).size);
    };
    checkPool();
    const [a, b] = open(),
      d = view(s, p).cases[0].documents[0];
    command(s, p, "board/evidence-blocks", {
      caseId: a.id,
      docId: d.id,
      quote: d.text.slice(0, 12),
      startOffset: 0,
      endOffset: 12,
      playerLabel: "A",
    });
    assert.throws(() =>
      command(s, p, "board/pin", { caseId: b.id, docId: d.id }),
    );
    assert.throws(() =>
      command(s, p, "board/move", {
        caseId: b.id,
        id: s.board.evidenceBlocks[0].id,
        x: 0.5,
        y: 0.5,
      }),
    );
    command(s, p, "statement", { caseId: a.id });
    command(s, p, "ready", { minutes: 15 });
    command(s, p, "statement", { caseId: b.id });
    assert.equal(b.deadline - a.deadline, 900000);
    const initial = now(s);
    closeCase(s, a);
    checkPool();
    assert.equal(open().at(-1).start, s.clock.isoNow);
    assert.equal(now(s), initial);
    assert.ok(b.deadline > now(s));
    assert.equal(a.closed, true);
    safe(view(s, p));
  }
});
test("M04.2 • czas podróży, modyfikator placówki i zaufanie", () => {
  for (const profile of profiles) {
    const s = fresh({ rngSeed: 10, weather: "STORM_BALTIC" });
    const p = { id: "test", online: true, location: "ANC_GDA_WRZ_HQ" };
    assignProfile(s, p, profile.profile_id);
    s.team.players.push(p);
    scale(s);
    const c = s.cases[0],
      mod = profile.modifiers;
    const run = (path, data) => command(s, p, path, { caseId: c.id, ...data });
    const base = structuredClone(s);
    delete base.team.players[0].profileId;
    const a = { caseId: c.id, poiId: sites.INST_PROKURATURA, code: "quiet" };
    command(base, base.team.players[0], "field", a);
    run("field", a);
    const expected =
      Math.ceil(
        (base.pendingActions[0].duration - 30) * mod.travel_time_mult +
          15 * (mod.traffic_penalty_mult ?? 1),
      ) + 15;
    assert.equal(s.pendingActions[0].duration, expected);
    run("ready");
    command(base, base.team.players[0], "ready", {});
    const range = (x) =>
      view(x, x.team.players[0]).institutions.find(
        (i) => i.id === "INST_PROKURATURA",
      ).actions[0].range;
    assert.equal(
      range(s)[0],
      Math.ceil(
        range(base)[0] * (mod.institution_time_mult.INST_PROKURATURA ?? 1) * 60,
      ) / 60,
    );
    const n = spec(c).interviews[0];
    run("interviews/start", { index: 0 });
    const bonus = n.npc_tags.reduce(
      (v, k) => v + (mod.interview_start_trust_bonus[k] || 0),
      0,
    );
    assert.equal(
      s.interviews[0].trust,
      1 +
        bonus +
        (mod.district_trust_bonus[place(s, p.location).district] || 0),
    );
  }
});
test("M04.2 • zamknięte zasoby poza mapą, wyszukiwaniem i żądaniami", async (t) => {
  const { api, connect, folder } = await setup(t);
  const user = await api("campaigns", { tutorialEnabled: false });
  const socket = await connect(user),
    caseId = user.state.cases[0].id;
  const source = JSON.parse(
    fs.readFileSync(folder + "/" + user.state.campaignId + ".json"),
  );
  const c = source.cases[0],
    module = spec(c);
  const all = await api("places", null, user);
  for (const slot of c.slots.filter(
    (x) => !user.state.cases[0].locations.some((y) => y.poi_id === x.id),
  )) {
    assert.ok(!all.places.some((x) => x.poi_id === slot.id));
    await api("field", { caseId, code: "quiet", poiId: slot.id }, user, 400);
  }
  for (const [index, n] of module.interviews.entries()) {
    if (n.unlocked_at_start) continue;
    const err = await api("interviews/start", { caseId, index }, user, 400);
    assert.deepEqual(
      err,
      await api("interviews/start", { caseId, index: 9999 }, user, 400),
    );
    await api("board/pin", { caseId, index }, user, 400);
  }
  for (const d of module.documents.filter((x) => !x.unlocked_at_start)) {
    await api("board/pin", { caseId, docId: d.doc_id }, user, 400);
    await api(
      "board/evidence-blocks",
      {
        caseId,
        docId: d.doc_id,
        quote: d.raw_text.slice(0, 8),
        playerLabel: "A",
        startOffset: 0,
        endOffset: 8,
      },
      user,
      400,
    );
    assert.ok(
      socket.frames.every((x) => !JSON.stringify(x).includes(d.doc_id)),
    );
  }
});

import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { once } from "node:events";
import { execFileSync } from "node:child_process";
import {
  atlas,
  dispatch,
  fresh,
  spec,
  pool,
  now,
  poi,
  scale,
  distance,
  place,
} from "../../backend/m04/world.mjs";
import { command, view } from "../../backend/m04/engine.mjs";
import { setup, safe } from "./common.mjs";
test("01 / mapa źródłowa", () => {
  assert.equal(atlas.bus_stops_count, 0);
  const places = atlas.places;
  assert.equal(new Set(places.map((p) => p.category)).size, 10);
  assert.equal(places.filter((x) => x.tier === 1).length, 52);
  assert.equal(new Set(places.map((p) => p.poi_id)).size, places.length);
  const sectors = new Set(atlas.bts_sectors.map((x) => x.id));
  assert.equal(sectors.size, 27);
  assert.ok(
    places.every(
      (p) =>
        sectors.has(p.bts_sector) && !JSON.stringify(p).includes("bus_stop"),
    ),
  );
  const cameras = places.filter((p) => p.cctv.has_camera);
  assert.ok(cameras.some((p) => p.cctv.clock_drift_sec !== 0));
  assert.ok(cameras.every((p) => [7, 14, 30].includes(p.cctv.retention_days)));
  for (const flag of [false, true])
    assert.equal(
      poi({ config: { useRealPoiNames: flag } }, places[0]).name,
      flag ? places[0].real_name : places[0].public_alias,
    );
});
test("02 / API, prywatne trasy i blokady rozmów", async (t) => {
  const { api, url } = await setup(t),
    p = await api("campaigns", {}),
    id = p.state.campaignId,
    caseId = p.state.cases[0].id;
  assert.equal(p.state.institutions.length, 13);
  assert.equal((await fetch(url + "/server-data/08")).status, 404);
  await api("campaigns/" + id + "/state", null, null, 400);
  const m = await api("places?city=Gdynia", null, p);
  assert.ok(m.places.length && m.places.every((x) => x.city === "Gdynia"));
  for (const [j, database] of p.state.databases.entries())
    assert.ok(
      (
        await api(
          "intranet/query",
          { database, query: ["Pa", "GD", "Tr", "la", "Ch"][j] },
          p,
        )
      ).result.length,
    );
  const [q, r] = await Promise.all(
    [1, 2].map(() => api("campaigns/" + id + "/join", {})),
  );
  const data = { caseId, index: 0 };
  const a = (await api("interviews/start", data, p)).state.interview;
  await api("interviews/start", data, q);
  await api("interviews/start", data, r, 400);
  const get = async () => api("campaigns/" + id + "/state", null, r);
  await api("interviews/" + a.id + "/switch-mode", data, p);
  assert.ok(!JSON.stringify(await get()).includes(a.lines[0]));
  await api("interviews/" + a.id + "/close", data, r, 400);
  await api("interviews/" + a.id + "/close", data, q);
  assert.ok(JSON.stringify(await get()).includes(a.lines[0]));
  await api(
    "board/evidence-blocks",
    {
      caseId,
      docId: p.state.cases[0].documents[0].id,
      quote: "x",
      startOffset: 0,
      endOffset: 8,
      playerLabel: "a",
    },
    p,
    400,
  );
});
test("03 / dokładna granica 60%, bez ujawniania trafienia", () => {
  const s = fresh({}),
    c = s.cases[0],
    p = { id: "p", online: true };
  s.team.players.push(p);
  command(s, p, "field", { caseId: c.id, code: "quiet", poiId: c.slots[0].id });
  command(s, p, "ready", {});
  const d = spec(c).documents.find(
    (x) =>
      c.docs.includes(x.doc_id) &&
      x.hidden_evidence_anchors.some((a) => a.exact_span_text.length % 5 === 0),
  );
  const a = d.hidden_evidence_anchors.find(
    (a) => a.exact_span_text.length % 5 === 0,
  );
  for (const delta of [-1, 0]) {
    const text = view(s, p).cases[0].documents.find(
      (x) => x.id === d.doc_id,
    ).text;
    const startOffset = text.indexOf(a.exact_span_text),
      endOffset = startOffset + a.exact_span_text.length * 0.6 + delta;
    command(s, { id: "p" }, "board/evidence-blocks", {
      caseId: c.id,
      docId: d.doc_id,
      startOffset,
      endOffset,
      quote: text.slice(startOffset, endOffset),
      playerLabel: "A",
    });
    assert.equal(
      s.board.evidenceBlocks.at(-1).matchedAnchorId,
      delta ? null : a.anchor_id,
    );
    safe(view(s, { id: "p" }));
  }
});
for (const n of [1, 2, 4, 8])
  test(
    "06 / " + n + " klientów WebSocket, wspólny zapis, czas i wyjście",
    async (t) => {
      const { api, connect } = await setup(t),
        first = await api("campaigns", { playerCount: n }),
        id = first.state.campaignId;
      const team = [first],
        clients = [await connect(first)];
      while (team.length < n) {
        const p = await api("campaigns/" + id + "/join", {
          name: "Zespół " + team.length,
        });
        team.push(p);
        clients.push(await connect(p));
      }
      const state = clients.at(-1).frames.at(-1);
      assert.equal(state.team.players.length, n);
      assert.equal(state.team.fieldVehiclesTotal, n < 3 ? 2 : n < 6 ? 3 : 4);
      assert.equal(state.team.npcSupport.length, n < 3 ? 2 : n < 6 ? 1 : 0);
      if (n === 8) await api("campaigns/" + id + "/join", {}, null, 400);
      const c = state.cases[0],
        d = c.documents[0];
      await Promise.all(
        team.map((p, j) =>
          api(
            "board/evidence-blocks",
            {
              caseId: c.id,
              docId: d.id,
              startOffset: j,
              endOffset: j + 6,
              quote: d.text.slice(j, j + 6),
              playerLabel: "Zapis " + j,
            },
            p,
          ),
        ),
      );
      const all = await Promise.all(
        team.map((p) =>
          api(
            "field",
            { caseId: c.id, poiId: c.locations[0].poi_id, code: "quiet" },
            p,
          ),
        ),
      );
      const pending = all
        .map((x) => x.state)
        .find((x) => x.pendingActions.length === n).pendingActions;
      const start = Date.parse(state.clock.isoNow),
        ends = pending.map((x) => Date.parse(x.endIso));
      assert.ok(pending.every((a) => Date.parse(a.startIso) === start));
      for (const end of [...new Set(ends)].sort((a, b) => a - b)) {
        const responses = await Promise.all(
          team.map((p) => api("campaigns/" + id + "/ready", {}, p)),
        );
        assert.equal(
          Math.max(...responses.map((x) => Date.parse(x.state.clock.isoNow))),
          end,
        );
      }
      for (
        let j = 0;
        j < 100 &&
        clients.some(
          (x) =>
            x.frames.at(-1).pendingActions.length ||
            Date.parse(x.frames.at(-1).clock.isoNow) !== Math.max(...ends),
        );
        j++
      )
        await delay(15);
      for (const client of clients) {
        const snap = client.frames.at(-1);
        assert.equal(
          new Set(snap.board.evidenceBlocks.map((b) => b.playerLabel)).size,
          n,
        );
        assert.equal(Date.parse(snap.clock.isoNow), Math.max(...ends));
        assert.equal(snap.pendingActions.length, 0);
      }
      if (n > 1) {
        const last = clients.at(-1).socket;
        const update = once(clients[0].socket, "message");
        last.close();
        await update;
        assert.equal(clients[0].frames.at(-1).team.players.length, n - 1);
        const restored = await connect(team.at(-1));
        assert.equal(restored.frames.at(-1).board.evidenceBlocks.length, n);
      }
    },
  );
test("07 / zapis po restarcie, migracja, odzyskanie kopii", async (t) => {
  const { api, folder } = await setup(t),
    p = await api("campaigns", {}),
    id = p.state.campaignId,
    file = folder + "/" + id + ".json";
  await api("campaigns/" + id + "/ready", { minutes: 60 }, p);
  const old = JSON.parse(fs.readFileSync(file));
  old.schemaVersion = "4.0";
  delete old.config.disabledSeedIds;
  fs.writeFileSync(file, JSON.stringify(old));
  const two = await setup(t, folder);
  await two.connect(p);
  const snap = await two.api("campaigns/" + id + "/state", null, p);
  assert.equal(snap.clock.isoNow, old.clock.isoNow);
  assert.equal(JSON.parse(fs.readFileSync(file)).schemaVersion, "4.2");
  fs.writeFileSync(file, "{");
  const three = await setup(t, folder);
  assert.equal(
    (await three.api("campaigns/" + id + "/state", null, p)).clock.isoNow,
    old.clock.isoNow,
  );
  if (fs.existsSync(".git")) {
    assert.equal(
      execFileSync("git", ["ls-files", "server-data/"], { encoding: "utf8" }),
      "",
    );
    execFileSync("git", ["check-ignore", "server-data/08"]);
  }
});
test("Reżyser • kolizje, wykluczenia, dryf, niezależne nasiona i limit terenu", () => {
  const [b, f] = [pool.main_cases[1], pool.main_cases[5]];
  const s = fresh({
    disabledCaseIds: pool.main_cases
      .filter((x) => x !== b && x !== f)
      .map((x) => x.case_id),
    disabledSeedIds: [b.truth_seeds[0].seed_id],
  });
  const c = dispatch(s, "MAIN");
  assert.ok(c.selectedSeedId && c.selectedSeedId !== b.truth_seeds[0].seed_id);
  assert.throws(() => dispatch(s, "MAIN"));
  for (const slot of c.slots) {
    assert.equal(s.world.lockedPois[slot.id], c.id);
    for (const id of slot.cameras)
      assert.ok(distance(place(s, id).coords, place(s, slot.id).coords) <= 150);
  }
  safe(view(s, {}));
});
test("Presja, pogoda, ruch, literalna delegacja i zmęczenie", () => {
  function travel(weather, events = [], poiId = "ANC_GDA_NOWY_PORT_BAR") {
    const s = fresh({ weather, events }),
      p = { online: true, id: "test" };
    s.team.players.push(p);
    command(s, p, "field", { caseId: s.cases[0].id, code: "quiet", poiId });
    return s.pendingActions[0].duration;
  }
  assert.equal(travel("STORM_BALTIC") - travel("CLEAR"), 15);
  assert.equal(travel("CLEAR", ["DERBY_MATCH_DAY"]) - travel("CLEAR"), 25);
  assert.equal(
    travel("CLEAR", ["ESTAKADA_REPAIR"], "ANC_GDY_BCT") -
      travel("CLEAR", [], "ANC_GDY_BCT"),
    25,
  );
  const s = fresh({ weather: "HEAVY_RAIN", tutorialEnabled: false }),
    p = { online: true, id: "test" };
  s.team.players.push(p);
  const c = s.cases[0],
    npc = s.team.npcSupport[0],
    caseId = c.id;
  for (const [hours, level] of [
    [10, "TIRED"],
    [6, "EXHAUSTED"],
  ]) {
    command(s, p, "field", {
      caseId,
      code: "observe",
      hours,
      delegate: npc.id,
      poiId: c.slots[0].id,
    });
    command(s, p, "ready", {});
    assert.equal(s.team.npcSupport[0].fatigue, level);
  }
  assert.ok(c.flags.weathered);
  command(s, p, "statement", { caseId });
  assert.equal(s.team.naczelnikPressureLevel, 1);
  command(s, p, "ready", { minutes: 361 });
  assert.equal(s.world.cityNodes.zasoby_wydzialu, -1);
});
test("Decyzja o ryzyku, sankcja i jednorazowe ostrzeżenie", () => {
  const s = fresh({}),
    p = { online: true, id: "x" },
    caseId = s.cases[0].id;
  s.team.players.push(p);
  const site = view(s, p).institutions[0].site;
  const visit = { caseId, code: "quiet", poiId: site };
  assert.equal(view(s, p).institutions[0].actions.length, 0);
  command(s, p, "field", visit);
  command(s, p, "ready", {});
  assert.equal(p.location, site);
  const i = view(s, p).institutions[0],
    a = i.actions.find((x) => x.visibility === "OVERT" && x.required === 2);
  const d = view(s, p).cases[0].documents[0];
  for (const startOffset of [0, 12])
    command(s, p, "board/evidence-blocks", {
      caseId,
      docId: d.id,
      startOffset,
      endOffset: startOffset + 10,
      quote: d.text.slice(startOffset, startOffset + 10),
      playerLabel: "Test",
    });
  const data = {
    caseId,
    institutionId: i.id,
    actionId: a.id,
    target: "Obiekt",
    blocks: s.board.evidenceBlocks.map((b) => b.id),
  };
  assert.throws(() => command(s, p, "institutions/request", data));
  command(s, p, "institutions/request", { ...data, ack: true });
  assert.equal(view(s, p).institutions[0].warning, null);
  command(s, p, "ready", {});
  assert.equal(
    s.world.cityNodes.prokuratura_rejonowa,
    a.penalty.prokuratura_rejonowa,
  );
  assert.ok(
    view(s, p).institutions[0].actions.find((x) => x.id === a.id).range[0] >=
      a.range[0] * 1.5,
  );
});
test("Antyspoiler • skok nad nieobserwowanym zdarzeniem i prywatne zapiski", async (t) => {
  const { api } = await setup(t),
    p = await api("campaigns", { tutorialEnabled: false }),
    id = p.state.campaignId,
    q = await api("campaigns/" + id + "/join", {});
  const start = Date.parse(p.state.clock.isoNow),
    route = "campaigns/" + id + "/ready";
  await api("notes", { text: "PRYWATNA HIPOTEZA" }, p);
  const idle = await api(route, { afk: true }, q);
  assert.ok(!JSON.stringify(idle).includes("PRYWATNA HIPOTEZA"));
  const { state } = await api(route, { minutes: 48 * 60 }, p);
  assert.equal(state.notes, "PRYWATNA HIPOTEZA");
  assert.equal(Date.parse(state.clock.isoNow) - start, 48 * 3600000);
  assert.equal(state.reports.length, 0);
});

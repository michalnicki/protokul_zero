import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { createServer } from "../../backend/m04/server.mjs";
import { templates } from "../../backend/m04/world.mjs";
export function safe(payload) {
  const raw = JSON.stringify(payload);
  assert.ok(
    !/"(truth_seeds|seed_documents|seed_interviews_overrides|valid_culprit_aliases|charge_keywords|twist|node_impact|selectedSeedId|server_truth|culprit|hidden_evidence_anchors|matchedAnchorId|is_red_herring|win_chain|outcomes|meaning|prosecutor_validation|unlock_condition|required_anchor|contaminatedTopics|exact_span_text)"\s*:/.test(
      raw,
    ),
    "Private field on wire",
  );
  for (const t of templates) {
    for (const seed of t.truth_seeds || [])
      if (seed.summary) assert.ok(!raw.includes(seed.summary));
    if (t.server_truth?.summary)
      assert.ok(!raw.includes(t.server_truth.summary));
    for (const d of [
      ...(t.documents || []),
      ...(t.truth_seeds || []).flatMap((x) => x.seed_documents),
    ])
      for (const a of d.hidden_evidence_anchors)
        assert.ok(!raw.includes(a.anchor_id), "Private reference on wire");
  }
}
export async function setup(
  t,
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "pz-")),
  providers = {
    auth: {},
    request: async () => {
      throw Error("Offline test");
    },
  },
) {
  const server = createServer(folder, providers).listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const sockets = [];
  t.after(async () => {
    for (const x of sockets) x.close();
    await new Promise((r) => server.close(r));
  });
  async function api(route, body, p, status = 200) {
    const r = await fetch(url + "/api/" + route, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + p?.token,
        "X-Campaign-Id": p?.state.campaignId || "",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json();
    safe(j);
    assert.equal(r.status, status, route + " " + (j.error || ""));
    return j;
  }
  async function connect(p) {
    const socket = new WebSocket(url.replace("http", "ws") + "/ws");
    sockets.push(socket);
    const client = { socket, frames: [] };
    socket.onmessage = (e) => {
      const frame = JSON.parse(e.data);
      safe(frame);
      client.frames.push(frame);
    };
    await once(socket, "open");
    const msg = once(socket, "message");
    socket.send(
      JSON.stringify({ token: p.token, campaignId: p.state.campaignId }),
    );
    await msg;
    return client;
  }
  return { url, api, connect, folder };
}

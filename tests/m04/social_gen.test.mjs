import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { DatabaseSync } from "node:sqlite";
import {
  databaseName,
  socialDir,
  source,
  migrate,
  digest,
} from "../../backend/m04/social_db.mjs";
import { options, generate } from "../../scripts/generate_social_10k.mjs";
import { audit } from "../../scripts/audit_social_db.mjs";
import {
  context,
  validateBatch,
  Similarity,
} from "../../scripts/social_validator.mjs";
import { plan, residents, gender } from "../../scripts/social_plan.mjs";

function fixture(t) {
  const base = fs.mkdtempSync(path.join(socialDir, ".generation-"));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, "server-data");
  fs.mkdirSync(root);
  for (const name of fs.readdirSync(socialDir))
    if (/^(01|02|03|1[012](_.*)?\.json|places_trojmiasto\.json)$/.test(name))
      fs.copyFileSync(path.join(socialDir, name), path.join(root, name));
  migrate(root, [path.join(socialDir, source)]);
  return root;
}
const read = (root, task) => {
  const db = new DatabaseSync(path.join(root, databaseName), {
    readOnly: true,
  });
  try {
    return task(db);
  } finally {
    db.close();
  }
};
function mock() {
  let sequence = 0;
  return (messages) => {
    const { zadania } = JSON.parse(messages[1].content);
    return zadania.map(({ i, odpowiedzi }) => {
      const token = digest(String(sequence++));
      if (!odpowiedzi) return { i, bio: "Profil próbny " + token };
      return {
        i,
        content: "Przejazd " + token + " próbny numer " + token,
        comments: odpowiedzi.map((_, k) => "Przystanek " + token + " " + k),
      };
    });
  };
}
const log = () => {};
test("Generator • walidacja komentarzy i wpisów, podobieństwo, styl i referencje", () => {
  const ctx = context(socialDir, ["tekst zabroniony"]);
  const authors = new Map([
      ["a", { gender: "K" }],
      ["b", { gender: "M" }],
    ]),
    groups = new Set(["g"]),
    index = new Similarity();
  const p = {
    author_id: "a",
    group_id: "g",
    poi_id: ctx.places[0].poi_id,
    city: ctx.places[0].city,
    district: ctx.places[0].district,
    case_id: ctx.cases[0].case_id,
    trigger_type: "PRE_CASE",
    content: "Zostałam przy drugim peronie pod daszkiem",
    comments: [],
    layer: "generated",
    publish_at_hour: -1,
  };
  const check = (patch, reason) =>
    assert.throws(
      () => validateBatch([{ ...p, ...patch }], ctx, authors, groups, index),
      (e) => e.reason === reason,
    );
  check({ content: "To on zabił człowieka." }, "spoiler");
  const variant = ctx.cases
    .flatMap((t) => t.truth_seeds || [])
    .find((v) => v.prosecutor_validation?.valid_culprit_aliases?.length);
  check(
    {
      content:
        "Na miejscu czeka " +
        variant.prosecutor_validation.valid_culprit_aliases[0],
    },
    "spoiler",
  );
  check(
    {
      trigger_type: "BACKGROUND",
      case_id: null,
      content: "To on zabił człowieka.",
    },
    "spoiler",
  );
  check(
    { comments: [{ author_id: "b", text: "To sprawca wypadku" }] },
    "spoiler",
  );
  check({ content: "Warto pamiętać o zasadach." }, "cliche");
  check({ content: "To tekst zabroniony." }, "cliche");
  check({ content: "Widziałem cię na przystanku" }, "gender");
  for (const k of ["author_id", "group_id", "poi_id"])
    check({ [k]: "invalid" }, "reference");
  check({ seed_id: "invalid" }, "seed");
  index.add(p.content);
  check({ content: p.content + "!" }, "duplicate");
  check({ content: p.content + " wczoraj." }, "duplicate");
});
test("Generator • przerwanie, wznowienie z dziennika, odrzucenie całej paczki i FTS", async (t) => {
  const root = fixture(t),
    cfg = options(
      ["--target=16", "--case-ratio=0.5", "--concurrency=1", "--retries=0"],
      {},
    ),
    answer = mock();
  let n = 0;
  const provider = async (_, messages) => {
    const items = answer(messages);
    if (items[0].content && ++n === 2)
      items.at(-1).content = "Warto pamiętać o dobrym stylu";
    return items;
  };
  await assert.rejects(
    generate(cfg, root, { provider, log }),
    (e) => e.reason === "cliche",
  );
  const file = path.join(root, "social_gen_progress.json");
  assert.equal(JSON.parse(fs.readFileSync(file)).posts, 4);
  assert.equal(
    read(root, (db) => db.prepare("SELECT count(*) n FROM posts_fts").get().n),
    449,
  );
  fs.writeFileSync(file, "{");
  await assert.rejects(
    generate({ ...cfg, resume: true, target: 17 }, root, { provider, log }),
    (e) => e.reason === "resume",
  );
  let attempts = 0;
  const r = await generate({ ...cfg, resume: true, retries: 3 }, root, {
    log,
    provider: async (_, m) => {
      const rows = answer(m);
      if (++attempts === 1) rows[1].content = rows[0].content;
      if (attempts === 2) rows[0].content = "To on zabił człowieka.";
      return rows;
    },
  });
  assert.ok(r.ok);
  assert.deepEqual(r.rejected, { cliche: 1, duplicate: 1, spoiler: 1 });
  assert.equal(r.profiles, 500);
  assert.equal(r.generatedCases, 8);
  assert.equal(r.posts, 461);
  assert.equal(r.fts, r.posts);
  assert.equal(JSON.parse(fs.readFileSync(file)).finished, true);
  assert.equal(
    read(
      root,
      (db) =>
        db
          .prepare(
            "SELECT count(*) n FROM posts_fts WHERE posts_fts MATCH 'przejazd AND probny'",
          )
          .get().n,
    ),
    16,
  );
  const again = await generate({ ...cfg, resume: true }, root, {
    log,
    provider: () => assert.fail(),
  });
  assert.deepEqual(again, r);
});
test("Generator • plan wariantów i wątków, bez generowania pełnej bazy", (t) => {
  const root = fixture(t),
    ctx = context(root);
  read(root, (db) => {
    const orig = db
      .prepare("SELECT * FROM profiles")
      .all()
      .map((a) => ({ ...a, gender: gender(a) }));
    const all = orig.concat(residents(orig, ctx, 280));
    const users = new Map(all.map((p) => [p.id, p]));
    assert.equal(users.size, 500);
    const jobs = plan(
      ctx,
      users,
      db.prepare("SELECT * FROM groups").all(),
      400,
      0.6,
    );
    const rows = jobs.flatMap((j) => j.posts);
    assert.equal(rows.length, 400);
    assert.equal(
      new Set(rows.filter((x) => x.case_id).map((x) => x.case_id)).size,
      22,
    );
    assert.equal(
      new Set(
        rows.filter((x) => x.seed_id).map((x) => x.case_id + "/" + x.seed_id),
      ).size,
      21,
    );
    for (const row of rows.filter(
      (x) => ctx.modules.get(x.case_id)?.truth_seeds?.length,
    ))
      assert.ok(row.seed_id);
    for (const j of jobs.filter((j) => j.thread)) {
      const span = j.posts.at(-1).publish_at_hour - j.posts[0].publish_at_hour;
      assert.ok(span >= 72 && span <= 120);
      assert.equal(j.posts[0].author_id, j.posts.at(-1).author_id);
      assert.equal(j.posts[0].comments[0].author_id, j.posts[1].author_id);
    }
  });
});
test("CLI • lokalny mock Ollama i OpenAI, --target=40 --dry-run, audyt na kopii", async (t) => {
  const root = fixture(t),
    base = path.dirname(root),
    answer = mock(),
    paths = new Set();
  const app = createServer(async (req, res) => {
    let raw = "";
    for await (const data of req) raw += data;
    const body = JSON.parse(raw);
    paths.add(req.url);
    if (
      /server_truth|valid_culprit_aliases|seed_id|case_id|raw_text/.test(raw) ||
      body.stream !== false
    ) {
      res.writeHead(400);
      res.end();
      return;
    }
    const content = JSON.stringify({ items: answer(body.messages) });
    const ollama = req.url === "/api/chat";
    if (!ollama && req.headers.authorization !== "Bearer dummy") {
      res.writeHead(401);
      res.end();
      return;
    }
    res.end(
      JSON.stringify(
        ollama
          ? { message: { content } }
          : { choices: [{ message: { content } }] },
      ),
    );
  });
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  t.after(() => app.close());
  for (const file of [
    "backend/m04/social_db.mjs",
    ...[
      "social_validator",
      "social_plan",
      "generate_social_10k",
      "audit_social_db",
    ].map((x) => "scripts/" + x + ".mjs"),
  ]) {
    fs.mkdirSync(path.dirname(path.join(base, file)), { recursive: true });
    fs.copyFileSync(path.join(socialDir, "..", file), path.join(base, file));
  }
  const env = {
    SystemRoot: process.env.SystemRoot || "",
    SOCIAL_BASE_URL: "http://127.0.0.1:" + app.address().port,
  };
  const cli = async (name, args = []) =>
    (
      await promisify(execFile)(
        process.execPath,
        ["scripts/" + name + ".mjs", ...args],
        { cwd: base, env },
      )
    ).stdout;
  const original = digest(fs.readFileSync(path.join(root, databaseName)));
  const preview = await cli("generate_social_10k", [
    "--target=40",
    "--dry-run",
  ]);
  assert.match(preview, /nowe wpisy 40 w tym sprawy 12/);
  assert.equal(
    digest(fs.readFileSync(path.join(root, databaseName))),
    original,
  );
  assert.ok(!fs.existsSync(path.join(root, "social_gen_progress.json")));
  fs.writeFileSync(
    path.join(base, ".env"),
    "SOCIAL_PROVIDER=openai\nOPENAI_API_KEY=dummy\nOPENAI_MODEL=mock\n",
  );
  await cli("generate_social_10k", ["--target=8"]);
  assert.deepEqual([...paths], ["/api/chat", "/v1/chat/completions"]);
  const result = JSON.parse(await cli("audit_social_db", ["--json"]));
  assert.equal(result.generated, 8);
  assert.equal(result.profiles, 500);
  assert.equal(result.leaks, 0);
  assert.ok(result.ok);
  assert.equal(
    result.bins.reduce((a, b) => a + b, 0) + result.delayed + result.outside,
    result.posts,
  );
  const db = new DatabaseSync(path.join(root, databaseName));
  try {
    db.exec(
      "UPDATE posts SET content='To on zabił człowieka' WHERE layer='generated'",
    );
    const bad = audit(db, context(root));
    assert.ok(bad.leaks > 0 && !bad.ok);
  } finally {
    db.close();
  }
});

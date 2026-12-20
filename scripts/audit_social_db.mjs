import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { socialDir, databaseName, fold } from "../backend/m04/social_db.mjs";
import {
  context,
  loadBlacklist,
  references,
  quality,
  Similarity,
} from "./social_validator.mjs";

export function audit(db, ctx) {
  const authors = new Map(
    db
      .prepare("SELECT * FROM profiles")
      .all()
      .map((a) => [a.id, a]),
  );
  const groups = new Set(
    db
      .prepare("SELECT id FROM groups")
      .all()
      .map((g) => g.id),
  );
  const replies = new Map(),
    index = new Similarity();
  let comments = 0;
  for (const c of db
    .prepare("SELECT * FROM comments ORDER BY post_id,offset_min")
    .iterate()) {
    if (!replies.has(c.post_id)) replies.set(c.post_id, []);
    replies.get(c.post_id).push(c);
    comments++;
  }
  const modules = new Map(ctx.cases.map((t) => [t.case_id, 0]));
  const seeds = new Map(
    ctx.cases.flatMap((t) =>
      (t.truth_seeds || []).map((v) => [t.case_id + "/" + v.seed_id, 0]),
    ),
  );
  const bins = Array(14).fill(0),
    triggers = {},
    invalid = {};
  let posts = 0,
    casePosts = 0,
    leaks = 0,
    review = 0,
    delayed = 0,
    outside = 0,
    generated = 0,
    generatedCases = 0;
  const fail = (k) => {
    invalid[k] = (invalid[k] || 0) + 1;
  };
  for (const a of authors.values())
    if (a.layer === "crowd_generated") {
      try {
        quality(a.bio, ctx, { short: true });
      } catch (e) {
        if (e.reason === "spoiler") leaks++;
        else fail(e.reason);
      }
      if (ctx.spoiler(a.name)) leaks++;
    }
  for (const p of db.prepare("SELECT * FROM posts ORDER BY rowid").iterate()) {
    posts++;
    p.comments = replies.get(p.id) || [];
    const newRow = p.layer === "generated",
      t = ctx.modules.get(p.case_id);
    if (newRow) {
      generated++;
      if (p.case_id) generatedCases++;
    }
    if (p.case_id) casePosts++;
    if (t) {
      modules.set(t.case_id, modules.get(t.case_id) + 1);
      const key = t.case_id + "/" + p.seed_id;
      if (seeds.has(key)) seeds.set(key, seeds.get(key) + 1);
    }
    triggers[p.trigger_type] = (triggers[p.trigger_type] || 0) + 1;
    if (p.trigger_type.startsWith("ON_")) delayed++;
    else if (Math.abs(p.publish_at_hour) > 168) outside++;
    else bins[Math.min(13, Math.floor((p.publish_at_hour + 168) / 24))]++;
    try {
      references(p, ctx, authors, groups);
      if (p.trigger_type.startsWith("ON_") && !t) fail("case");
    } catch (e) {
      fail(e.reason);
    }
    const texts = [p.content, ...p.comments.map((x) => x.text)];
    if (ctx.spoiler(texts.join(" "))) {
      if (
        newRow ||
        !t ||
        !p.trigger_type.startsWith("ON_") ||
        ctx.spoiler(texts.join(" "), true)
      )
        leaks++;
      else review++;
    }
    if (newRow) {
      if (index.duplicate(p.content)) fail("duplicate");
      for (const [i, text] of texts.entries()) {
        try {
          quality(text, ctx, { short: i > 0 });
        } catch (e) {
          if (e.reason !== "spoiler") fail(e.reason);
        }
      }
    }
    index.add(p.content);
  }
  const count = (sql) => db.prepare(sql).get().n;
  const fts = count("SELECT count(*) n FROM posts_fts");
  db.function("audit_fold", { deterministic: true }, fold);
  const okIndex =
    fts === posts &&
    !db
      .prepare(
        "SELECT 1 FROM posts p LEFT JOIN posts_fts f ON p.rowid=f.rowid WHERE f.rowid IS NULL OR instr(f.content,audit_fold(p.content))<>1 LIMIT 1",
      )
      .get();
  const intact =
    db.prepare("PRAGMA quick_check").get().quick_check === "ok" &&
    !db.prepare("PRAGMA foreign_key_check").get();
  const rejected = count(
    "SELECT count(*) n FROM sqlite_master WHERE name='social_rejections'",
  )
    ? Object.fromEntries(
        db
          .prepare("SELECT * FROM social_rejections")
          .all()
          .map((x) => [x.reason, x.n]),
      )
    : {};
  const coverage = (map) => ({
    total: map.size,
    covered: [...map.values()].filter(Boolean).length,
    counts: [...map.values()],
  });
  const run = count(
    "SELECT count(*) n FROM sqlite_master WHERE name='social_generation'",
  )
    ? db.prepare("SELECT target,ratio,finished FROM social_generation").get()
    : null;
  const complete =
    !run ||
    (!!run.finished &&
      generated === run.target &&
      generatedCases === Math.round(run.target * run.ratio));
  return {
    profiles: authors.size,
    posts,
    comments,
    casePosts,
    percent: posts ? +((100 * casePosts) / posts).toFixed(2) : 0,
    generated,
    generatedCases,
    modules: coverage(modules),
    seeds: coverage(seeds),
    triggers,
    bins,
    outside,
    delayed,
    fts,
    okIndex,
    intact,
    rejected,
    invalid,
    leaks,
    review,
    complete,
    ok: complete && intact && okIndex && !leaks && !Object.keys(invalid).length,
  };
}
export function printAudit(r) {
  const describe = (x) =>
    x.covered + "/" + x.total + " · liczebności " + x.counts.join(", ");
  console.log(
    [
      "PO DRODZE • audyt lokalny",
      "Profile " +
        r.profiles +
        " · wpisy " +
        r.posts +
        " · komentarze " +
        r.comments,
      "Sprawy " +
        r.casePosts +
        " (" +
        r.percent +
        "%) · nowe wpisy " +
        r.generated +
        " w tym sprawy " +
        r.generatedCases,
      "Moduły " + describe(r.modules),
      "Warianty " + describe(r.seeds),
      "Publikacje " + JSON.stringify(r.triggers),
      "Przedziały 24 h od −168 do +168 h (ostatni domknięty)",
      r.bins.map((n, i) => i * 24 - 168 + "h → " + n).join(" | "),
      "Poza przedziałem " + r.outside + " · zależne od zdarzeń " + r.delayed,
      "Odrzucone paczki · duplikaty " +
        (r.rejected.duplicate || 0) +
        " · klisze " +
        (r.rejected.cliche || 0) +
        " · wszystkie przyczyny " +
        JSON.stringify(r.rejected),
      "Skan słownikowy · podejrzenia wycieku " +
        r.leaks +
        " · trafienia w starszych reakcjach po zdarzeniu " +
        r.review,
      "Błędy danych " +
        JSON.stringify(r.invalid) +
        " · FTS5 " +
        r.fts +
        " · zgodność indeksu " +
        r.okIndex +
        " · SQLite " +
        r.intact,
      "Generowanie zakończone " +
        r.complete +
        " · wynik " +
        (r.ok ? "OK" : "SPRAWDŹ"),
    ].join("\n"),
  );
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  let db;
  try {
    db = new DatabaseSync(path.join(socialDir, databaseName), {
      readOnly: true,
    });
    db.exec("BEGIN");
    const list =
      process.argv.find((x) => x.startsWith("--blacklist="))?.slice(12) ||
      process.env.SOCIAL_BLACKLIST;
    const report = audit(db, context(socialDir, loadBlacklist(list)));
    if (process.argv.includes("--json")) console.log(JSON.stringify(report));
    else printAudit(report);
    if (!report.ok) process.exitCode = 1;
  } catch (e) {
    console.error("Audyt przerwany", e.reason || e.code || e.name);
    process.exitCode = 1;
  } finally {
    db?.close();
  }
}

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
export const socialDir = fileURLToPath(
  new URL("../../server-data/", import.meta.url),
);
export const source = "15_portal_spolecznosciowy_trojmiasto.json";
export const databaseName = "social_trojmiasto.sqlite";
export const digest = (value) =>
  createHash("sha256").update(value).digest("hex").slice(0, 20);
export const fold = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replaceAll("ł", "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const indexText = (s) =>
  fold(s) + " " + fold(String(s ?? "").replace(/[-_.]/g, ""));
const schema = `
 CREATE TABLE IF NOT EXISTS groups(id TEXT PRIMARY KEY,name TEXT NOT NULL,city TEXT,description TEXT);
 CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY,name TEXT NOT NULL,handle TEXT,layer TEXT,city TEXT,district TEXT,bio TEXT,tags_json TEXT,avatar_photo TEXT,avatar_initials TEXT,avatar_color TEXT,verified INTEGER);
 CREATE TABLE IF NOT EXISTS posts(
 id TEXT PRIMARY KEY, author_id TEXT NOT NULL REFERENCES profiles(id),group_id TEXT NOT NULL REFERENCES groups(id),
 city TEXT,district TEXT,tags_json TEXT,content TEXT NOT NULL,image TEXT,poi_id TEXT,publish_at_hour REAL NOT NULL,
 case_id TEXT,seed_id TEXT,trigger_type TEXT NOT NULL,trigger_value TEXT,weather_req TEXT,likes INTEGER,shares INTEGER,layer TEXT);
 CREATE TABLE IF NOT EXISTS comments(id TEXT PRIMARY KEY,post_id TEXT NOT NULL REFERENCES posts(id),author_id TEXT REFERENCES profiles(id),author_name TEXT,text TEXT NOT NULL,offset_min REAL NOT NULL);
 CREATE INDEX IF NOT EXISTS posts_time ON posts(publish_at_hour DESC,id);
 CREATE INDEX IF NOT EXISTS posts_event ON posts(case_id,trigger_type);
 CREATE INDEX IF NOT EXISTS posts_geo ON posts(city,district);
 CREATE INDEX IF NOT EXISTS posts_author ON posts(author_id);
 CREATE INDEX IF NOT EXISTS replies ON comments(post_id,offset_min);
 CREATE VIRTUAL TABLE IF NOT EXISTS posts_fts USING fts5(content,comments,authors,district,metadata,tokenize='unicode61 remove_diacritics 2', prefix='2 3');
`;
function requireValue(ok) {
  if (!ok) throw Error("Nieprawidłowy rekord portalu");
}
function tags(row) {
  const list = row.tags ?? JSON.parse(row.tags_json || "[]");
  requireValue(Array.isArray(list) && list.every((x) => typeof x === "string"));
  return JSON.stringify(list);
}
function publication(p) {
  const raw = String(p.trigger_type || p.trigger || p.type || "").trim();
  const [kind, ...rest] = raw.split(":");
  const layer = String(p.layer || "").toUpperCase();
  let type =
    kind.toUpperCase() ||
    (["WEATHER", "PRE_CASE", "CASE_OSINT"].includes(layer) ||
    layer.startsWith("ON_")
      ? layer
      : "BACKGROUND");
  let value = p.trigger_value ?? (rest.join(":") || null);
  if (type === "POST") type = "BACKGROUND";
  if (type === "CASE_OSINT") type = "PRE_CASE";
  if (type === "ON_START") type = "ON_OPEN";
  if (type === "ON_ACTION") type = "ON_PLAYER_ACTION";
  if (type === "ON_LEAK") {
    type = "ON_PLAYER_ACTION";
    value = "on_leak";
  }
  if (["ON_STRONG", "ON_WEAK", "ON_DISMISSED"].includes(type)) {
    value = type.slice(3).toLowerCase();
    type = "ON_CLOSE";
  }
  if (type === "ON_PLAYER_ACTION") {
    value = String(value ?? "").replace(/^on_action:/i, "");
    if (/^(on_)?leak$/i.test(value)) value = "on_leak";
    requireValue(value);
  }
  if (type === "ON_CLOSE" && value)
    value = String(value)
      .toLowerCase()
      .replace(/^on_close:/, "");
  if (type === "ON_ESCALATION" && value != null)
    value = String(value).replace(/^on_escalation:?/i, "") || null;
  if (type === "ON_OPEN") value = null;
  requireValue(
    [
      "BACKGROUND",
      "PRE_CASE",
      "WEATHER",
      "ON_OPEN",
      "ON_PLAYER_ACTION",
      "ON_ESCALATION",
      "ON_CLOSE",
    ].includes(type),
  );
  if (type.startsWith("ON_") || p.seed_id != null) requireValue(p.case_id);
  const weather = p.weather_req ?? (type === "WEATHER" ? value : null);
  if (type === "WEATHER") requireValue(typeof weather === "string" && weather);
  const at = Number(p.publish_at_hour ?? p.relative_hours ?? 0);
  requireValue(Number.isFinite(at));
  return { type, value, at, weather };
}
function loadPack(file, rows) {
  const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  function ingest(item) {
    if (Array.isArray(item)) {
      for (const entry of item) ingest(entry);
      return;
    }
    requireValue(item && typeof item === "object");
    let bundle = false;
    for (const name of Object.keys(rows))
      if (
        Array.isArray(item[name]) &&
        !(name === "comments" && item.content != null)
      ) {
        for (const x of item[name]) rows[name].push(x);
        bundle = true;
      }
    if (item.case_reactive_posts) {
      bundle = true;
      const cases = item.case_reactive_posts;
      if (Array.isArray(cases)) rows.posts.push(...cases);
      else
        for (const [key, posts] of Object.entries(cases)) {
          // Old PORTAL_* snapshots already use position-based IDs for pack 15.
          // Extensions do not share that namespace, even for the same case.
          posts.forEach((p, i) =>
            rows.posts.push({
              ...p,
              case_id: key,
              id:
                p.id ||
                (path.basename(file) === source
                  ? "R_" + digest(key + "|" + i)
                  : null),
            }),
          );
        }
    }
    if (bundle) return;
    const { type, ...data } = item;
    const table = {
      post: "posts",
      comment: "comments",
      group: "groups",
      profile: "profiles",
    }[String(type).toLowerCase()];
    if (table) rows[table].push(item.data ?? data);
    else if (item.post_id && item.text) rows.comments.push(item);
    else if (item.author_id && item.content != null) rows.posts.push(item);
    else if (item.id && item.handle) rows.profiles.push(item);
    else if (item.id && item.name) rows.groups.push(item);
    else requireValue(false);
  }
  if (file.toLowerCase().endsWith(".jsonl")) {
    for (const line of text.split(/\r?\n/))
      if (line.trim()) ingest(JSON.parse(line));
  } else ingest(JSON.parse(text));
}
export function defaultPacks(root) {
  const extra = path.join(root, "social-packs");
  return [path.join(root, source), ...filesIn(extra)];
}
export function filesIn(folder) {
  return fs.existsSync(folder)
    ? fs
        .readdirSync(folder)
        .filter((n) => /\.jsonl?$/i.test(n))
        .sort()
        .map((n) => path.join(folder, n))
    : [];
}
export function migrate(root = socialDir, files = defaultPacks(root)) {
  const rows = { groups: [], profiles: [], posts: [], comments: [] };
  for (const file of files) loadPack(file, rows);
  const db = new DatabaseSync(path.join(root, databaseName));
  try {
    db.exec(
      "PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE;",
    );
    db.exec(schema);
    // Always preserve rowids: the FTS index uses the post's rowid.
    function writer(table, columns) {
      const names = columns.split(" ");
      return db.prepare(
        "INSERT INTO " +
          table +
          "(" +
          names +
          ") VALUES (" +
          names.map(() => "?") +
          ") ON CONFLICT(id) DO UPDATE SET " +
          names.slice(1).map((n) => n + "=excluded." + n),
      );
    }
    const group = writer("groups", "id name city description");
    const author = writer(
      "profiles",
      "id name handle layer city district bio tags_json avatar_photo avatar_initials avatar_color verified",
    );
    const post = writer(
      "posts",
      "id author_id group_id city district tags_json content image poi_id publish_at_hour case_id seed_id trigger_type trigger_value weather_req likes shares layer",
    );
    const comment = writer(
      "comments",
      "id post_id author_id author_name text offset_min",
    );
    for (const g of rows.groups)
      group.run(g.id, g.name, g.city ?? "", g.description ?? "");
    for (const a of rows.profiles)
      author.run(
        a.id,
        a.name,
        a.handle ?? "",
        a.layer ?? "",
        a.city ?? "",
        a.district ?? "",
        a.bio ?? "",
        tags(a),
        a.avatar_photo ?? null,
        a.avatar_initials ?? a.name.slice(0, 2),
        a.avatar_color ?? null,
        Number(!!a.verified),
      );
    const people = new Map(
      db
        .prepare("SELECT id,city,district,name FROM profiles")
        .all()
        .map((a) => [a.id, a]),
    );
    for (const p of rows.posts) {
      const a = people.get(p.author_id);
      requireValue(a && typeof p.content === "string");
      const { type, value, at, weather } = publication(p);
      const id =
        p.id ||
        (type.startsWith("ON_") ? "R_" : "P_") +
          digest(
            JSON.stringify([
              p.author_id,
              p.group_id,
              p.content,
              at,
              p.case_id,
              p.seed_id,
              type,
              value,
              weather,
            ]),
          );
      post.run(
        id,
        p.author_id,
        p.group_id,
        p.city || a.city,
        p.district || a.district,
        tags(p),
        p.content,
        p.image ?? null,
        p.poi_id ?? null,
        at,
        p.case_id ?? null,
        p.seed_id ?? null,
        type,
        value,
        weather,
        p.likes ?? 0,
        p.shares ?? 0,
        p.layer ?? "",
      );
      for (const x of p.comments || [])
        rows.comments.push({ ...x, post_id: id });
    }
    for (const x of rows.comments) {
      // The legacy archive encoded the elapsed minutes with a minus sign.
      const offset = Math.abs(Number(x.offset_min ?? 0));
      requireValue(Number.isFinite(offset));
      const id =
        x.id ||
        "C_" +
          digest(
            JSON.stringify([
              x.post_id,
              x.author_id ?? x.author_name,
              x.text,
              x.offset_min ?? 0,
            ]),
          );
      comment.run(
        id,
        x.post_id,
        x.author_id ?? null,
        x.author_name ?? people.get(x.author_id)?.name ?? "",
        x.text,
        offset,
      );
    }
    indexPosts(db);
    db.exec("COMMIT");
    return Object.fromEntries(
      [...Object.keys(rows), "posts_fts"].map((k) => [
        k,
        db.prepare("SELECT count(*) n FROM " + k).get().n,
      ]),
    );
  } catch (e) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw e;
  } finally {
    db.close();
  }
}
// Append inside a batch transaction, or rebuild the complete index at the end.
export function indexPosts(db, after = 0) {
  db.function("folded", { deterministic: true }, indexText);
  if (!after) db.exec("DELETE FROM posts_fts");
  db.prepare(
    `
 INSERT INTO posts_fts(rowid,content,comments,authors,district,metadata)
 SELECT p.rowid,folded(p.content),
 folded((SELECT group_concat(coalesce(c.author_name,'')||' '||c.text,' ') FROM comments c WHERE c.post_id=p.id)),
 folded(a.name||' '||a.handle),folded(p.district),
 folded(p.city||' '||g.name||' '||p.tags_json||' '||a.bio||' '||a.tags_json)
 FROM posts p JOIN profiles a ON a.id=p.author_id JOIN groups g ON g.id=p.group_id WHERE p.rowid>?`,
  ).run(after);
}
export function openSocial(root) {
  const file = path.join(root, databaseName);
  if (!fs.existsSync(file)) migrate(root);
  const db = new DatabaseSync(file, { readOnly: true });
  db.exec("PRAGMA busy_timeout=5000");
  db.function("folded", { deterministic: true }, indexText);
  return db;
}

// Build a permission-filtered relation before searching, counting, paging or saving.
// JSON bindings carry only the few cases and events of this particular campaign.
export function visibility(ctx) {
  const sql = `WITH published AS (
 SELECT p.rowid rid,p.publish_at_hour at,0 serial FROM posts p
 WHERE p.trigger_type IN ('BACKGROUND','PRE_CASE','WEATHER') AND p.publish_at_hour<=?
 AND (p.trigger_type!='WEATHER' OR p.weather_req IN (SELECT value FROM json_each(?)))
 AND ((p.case_id IS NULL AND p.seed_id IS NULL) OR EXISTS (
   SELECT 1 FROM json_each(?) j WHERE p.case_id=j.value->>'$.id'
     AND (p.seed_id IS NULL OR p.seed_id=j.value->>'$.seed')))
 UNION ALL
 SELECT p.rowid, j.value->>'$.at', j.value->>'$.serial'
 FROM json_each(?) j CROSS JOIN posts p INDEXED BY posts_event
 WHERE p.case_id=j.value->>'$.id' AND p.trigger_type=j.value->>'$.type'
 AND (p.seed_id IS NULL OR p.seed_id=j.value->>'$.seed')
 AND p.trigger_value IS (j.value->>'$.value')
 )
 `;
  return {
    sql,
    args: [
      ctx.hour,
      JSON.stringify(ctx.conditions),
      JSON.stringify(ctx.cases),
      JSON.stringify(ctx.events),
    ],
  };
}
const from = " FROM published v JOIN posts p ON p.rowid=v.rid ";
export function unread(db, ctx, player) {
  const read = player?.socialRead;
  const { sql, args } = visibility(ctx);
  return db
    .prepare(
      sql +
        "SELECT count(*) n" +
        from +
        `WHERE v.at>=0 AND
 (v.at>? OR v.serial>? OR (p.trigger_type='WEATHER' AND p.weather_req NOT IN (SELECT value FROM json_each(?))))`,
    )
    .get(
      ...args,
      read?.hour ?? -1,
      read?.serial ?? 0,
      JSON.stringify(read?.conditions ?? []),
    ).n;
}
export function facets(db, ctx, city) {
  const { sql, args } = visibility(ctx);
  const values = (col, filter = "", params = []) =>
    db
      .prepare(sql + "SELECT DISTINCT " + col + " label" + from + filter)
      .all(...args, ...params)
      .map((x) => x.label);
  return {
    cities: values("p.city"),
    districts: values(
      "p.district",
      city ? " WHERE p.city=?" : "",
      city ? [city] : [],
    ),
    tags: values("t.value", ",json_each(p.tags_json) t"),
  };
}
export function queryPosts(
  db,
  ctx,
  {
    words = [],
    scope = "all",
    author,
    postId,
    city,
    district,
    group,
    tag,
    limit = 1,
    page = 1,
    cursor,
  },
) {
  const { sql, args } = visibility(ctx);
  const conditions = [];
  const add = (part, ...values) => {
    conditions.push(part);
    args.push(...values);
  };
  if (scope === "shift") add("v.at>=0");
  if (scope === "archive") add("v.at<0");
  if (postId) add("p.id=?", postId);
  if (author) add("p.author_id=?", author);
  if (city) add("p.city=?", city);
  if (district) add("p.district=?", district);
  if (group) add("p.group_id=?", group);
  if (tag)
    add(
      "EXISTS (SELECT 1 FROM json_each(p.tags_json) WHERE folded(value)=folded(?))",
      tag,
    );
  if (words.length) {
    // Tokens are normalized before quoting. Never accept raw MATCH expressions.
    add(
      "p.rowid IN (SELECT rowid FROM posts_fts WHERE posts_fts MATCH ?)",
      words.map((w) => '"' + w + '"*').join(" AND "),
    );
    // The index contains scheduled replies too. Recheck candidates with future replies
    // against only their public text so even a hit count cannot reveal a reply early.
    add(
      `(NOT EXISTS(SELECT 1 FROM comments c WHERE c.post_id=p.id AND c.offset_min>(?-v.at)*60)
     OR (SELECT ${words.map(() => "instr(' '||visible,' '||?)>0").join(" AND ")} FROM
       (SELECT folded(p.content||' '||p.city||' '||p.district||' '||p.tags_json||' '||
        a.name||' '||a.handle||' '||a.bio||' '||a.tags_json||' '||g.name||' '||
        coalesce((SELECT group_concat(coalesce(c.author_name,'')||' '||c.text,' ') FROM comments c
         WHERE c.post_id=p.id AND c.offset_min<=(?-v.at)*60),'') ) visible
        FROM profiles a JOIN groups g ON g.id=p.group_id WHERE a.id=p.author_id)))`,
      ctx.hour,
      ...words,
      ctx.hour,
    );
  }
  const where = () =>
    from + (conditions.length ? "WHERE " + conditions.join(" AND ") : "");
  const total = db.prepare(sql + "SELECT count(*) n" + where()).get(...args).n;
  if (cursor)
    add("(v.at<? OR (v.at=? AND p.id>?))", cursor[0], cursor[0], cursor[1]);
  const rows = db
    .prepare(
      sql +
        "SELECT p.*,v.at" +
        where() +
        " ORDER BY v.at DESC,p.id ASC LIMIT ? OFFSET ?",
    )
    .all(...args, limit + 1, cursor ? 0 : (page - 1) * limit);
  const hasMore = rows.length > limit;
  if (hasMore) rows.pop();
  const last = rows.at(-1);
  const nextCursor = hasMore
    ? Buffer.from(JSON.stringify([last.at, last.id])).toString("base64url")
    : null;
  const replies = db.prepare(
    "SELECT * FROM comments WHERE post_id=? AND offset_min<=? ORDER BY offset_min,rowid",
  );
  for (const p of rows) {
    p.tags = JSON.parse(p.tags_json);
    p.comments = replies.all(p.id, (ctx.hour - p.at) * 60 + 1e-8);
  }
  return { rows, hasMore, nextCursor, total };
}

import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { check } from "./world.mjs";
const envFile = new URL("../../.env", import.meta.url);
export function configuredPasscode() {
  return (
    process.env.ACCESS_PASSCODE ??
    (fs.existsSync(envFile)
      ? parseEnv(fs.readFileSync(envFile, "utf8")).ACCESS_PASSCODE
      : "") ??
    ""
  );
}
const first = (s) => s?.split(",")[0].trim();
const local = (req) =>
  ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
export function origin(req) {
  const proto =
    (local(req) && first(req.headers["x-forwarded-proto"])) ||
    (req.socket.encrypted ? "https" : "http");
  const host =
    (local(req) && first(req.headers["x-forwarded-host"])) || req.headers.host;
  check(
    ["http", "https"].includes(proto) && host && /^[\w.\[\]:-]+$/.test(host),
  );
  const result = new URL(proto + "://" + host).origin;
  if (req.headers.origin)
    check(req.headers.origin === result, "Niezgodne źródło żądania");
  return result;
}
export function createAccess(folder, passcode) {
  const attempts = new Map();
  function limiter(req, scope) {
    const key =
      ((local(req) && req.headers["cf-connecting-ip"]) ||
        req.socket.remoteAddress) +
      "|" +
      scope;
    const now = Date.now();
    if (attempts.size > 500)
      for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
    let entry = attempts.get(key);
    if (!entry || entry.until <= now) {
      entry = { until: now + 60000, count: 0 };
      attempts.set(key, entry);
    }
    if (++entry.count > 10)
      throw Object.assign(Error("Zbyt wiele prób. Odczekaj minutę."), {
        client: true,
        status: 429,
      });
    return () => attempts.delete(key);
  }
  if (!passcode) return { limiter, allowed: () => true };
  const keyFile = path.join(folder, ".access-key");
  if (!fs.existsSync(keyFile))
    fs.writeFileSync(keyFile, randomBytes(32), {
      flag: "wx",
      mode: 0o600,
      flush: true,
    });
  const secret = fs.readFileSync(keyFile);
  check(secret.length === 32);
  const mac = (s) => createHmac("sha256", secret).update(s).digest();
  const expected = mac("access:" + passcode);
  const sign = (value) => createHmac("sha256", expected).update(value).digest();
  function allowed(req) {
    const parts = req.headers.cookie?.match(
      /(?:^|;\s*)pz_access=(\d{13}\.[a-f0-9]{32})\.([a-f0-9]{64})(?:;|$)/,
    );
    return (
      !!parts &&
      Number(parts[1].split(".")[0]) > Date.now() &&
      timingSafeEqual(sign(parts[1]), Buffer.from(parts[2], "hex"))
    );
  }
  async function gate(req, res, url, base, send) {
    const login = url.pathname === "/api/access" && req.method === "POST";
    const form = req.headers["content-type"]?.startsWith(
      "application/x-www-form-urlencoded",
    );
    if (login) {
      const success = limiter(req, "login");
      let raw = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        raw += part;
        check(raw.length <= 4096);
      }
      const value = form
        ? new URLSearchParams(raw).get("passcode")
        : JSON.parse(raw || "{}").passcode;
      if (
        typeof value === "string" &&
        timingSafeEqual(mac("access:" + value), expected)
      ) {
        success();
        const stamp =
          Date.now() + 7 * 86400000 + "." + randomBytes(16).toString("hex");
        res.setHeader(
          "Set-Cookie",
          "pz_access=" +
            stamp +
            "." +
            sign(stamp).toString("hex") +
            "; Path=/; Max-Age=604800; HttpOnly; SameSite=Lax" +
            (base.startsWith("https:") ? "; Secure" : ""),
        );
        if (!form) return send({ ok: true });
        const id = url.searchParams.get("session");
        res.writeHead(303, {
          Location: id ? "/?session=" + encodeURIComponent(id) : "/",
        });
        return res.end();
      }
    }
    if (url.pathname !== "/" && !(login && form))
      return send({ error: "Wymagane hasło dostępu." }, 401);
    const target =
      "/api/access" +
      (url.searchParams.has("session")
        ? "?session=" + encodeURIComponent(url.searchParams.get("session"))
        : "");
    res.writeHead(401, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Protokół Zero · Dostęp</title>
  <style>body{margin:0;display:grid;place-items:center;min-height:100dvh;background:radial-gradient(ellipse at 70% 20%,#284146,#101719 70%);color:#eaf1f2;font:16px system-ui}form{width:min(80vw,340px);padding:32px;background:#111b20;border:1px solid #ffffff30;border-radius:10px}small{color:#ebb476;letter-spacing:.2em}input,button{box-sizing:border-box;width:100%;margin-top:12px;padding:12px;font:inherit;border:1px solid #67777f;background:#18282e;color:white;border-radius:5px}button{background:#edb36f;color:#151c1e;font-weight:bold;cursor:pointer}p{color:#ffc6a5}</style>
  <form method="post" action="${target}"><small>PROTOKÓŁ ZERO</small><h1>Wejście do służby</h1>${login ? "<p>Nieprawidłowe hasło dostępu.</p>" : ""}<label>Hasło serwera<input name="passcode" type="password" required autofocus autocomplete="current-password"></label><button>Otwórz lobby</button></form></html>`);
  }
  return { allowed, gate, limiter };
}

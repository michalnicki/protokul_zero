import fs from "node:fs";
import path from "node:path";
import { fork, execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";
const repo = fileURLToPath(new URL("../", import.meta.url));
const run = promisify(execFile);

// Fetch only the configured upstream. Pull the inspected local ref so a second
// network fetch cannot introduce different files after the checks.
export async function update(root = repo, log = console.log) {
  const git = async (...args) =>
    (
      await run("git", args, {
        cwd: root,
        windowsHide: true,
        timeout: 60000,
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: "0",
          GCM_INTERACTIVE: "Never",
        },
      })
    ).stdout.trim();
  const dirty = async () =>
    !!(await git("status", "--porcelain", "--untracked-files=normal"));
  const skip = () => {
    log("LIVE • Są lokalne zmiany. Pomijam aktualizację Git.");
    return false;
  };
  if (await dirty()) return skip();
  const branch = await git("symbolic-ref", "--short", "HEAD");
  const upstream = await git(
    "rev-parse",
    "--symbolic-full-name",
    "@{upstream}",
  );
  const remote = await git("config", "--get", "branch." + branch + ".remote");
  const merge = await git("config", "--get", "branch." + branch + ".merge");
  if (
    !merge.startsWith("refs/heads/") ||
    !upstream.startsWith("refs/remotes/") ||
    remote.startsWith("-")
  )
    throw Error("upstream");
  await git("fetch", "--no-tags", remote, merge + ":" + upstream);
  const head = await git("rev-parse", "HEAD");
  const target = await git("rev-parse", upstream);
  if (head === target || (await git("merge-base", head, target)) === target)
    return false;
  if ((await git("merge-base", head, target)) !== head) {
    log("LIVE • Historia gałęzi się rozeszła. Pomijam aktualizację.");
    return false;
  }
  if (
    await git(
      "diff",
      "--name-only",
      head,
      target,
      "--",
      "server-data",
      ".env",
      "frontend/assets/places",
      "frontend/assets/dvr",
    )
  ) {
    log(
      "LIVE • Aktualizacja obejmuje prywatne ścieżki. Pomijam pobieranie zmian.",
    );
    return false;
  }
  if (
    (await dirty()) ||
    branch !== (await git("symbolic-ref", "--short", "HEAD")) ||
    head !== (await git("rev-parse", "HEAD")) ||
    target !== (await git("rev-parse", upstream))
  )
    return skip();
  await git(
    "pull",
    "--ff-only",
    "--no-rebase",
    "--no-autostash",
    ".",
    upstream,
  );
  log("LIVE • Zaktualizowano bieżącą gałąź. Odśwież grę klawiszem F5.");
  return true;
}
function start() {
  const auto = process.argv.slice(2).includes("--auto-pull");
  let child,
    debounce,
    poll,
    closing = false,
    pulling = false,
    pending = false;
  function launch() {
    if (closing) return;
    child = fork(path.join(repo, "backend/m04/server.mjs"), [], {
      cwd: repo,
      windowsHide: true,
    });
    child.once("exit", (code) => {
      child = null;
      if (pending && !pulling && !closing) {
        pending = false;
        launch();
      } else if (!closing && code)
        console.warn(
          "LIVE • Serwer zatrzymany. Sprawdź dane i port. Zapisz plik kodu, aby ponowić start.",
        );
    });
  }
  function restart() {
    clearTimeout(debounce);
    pending = true;
    debounce = setTimeout(() => {
      if (closing || pulling) return;
      if (child) child.kill();
      else {
        pending = false;
        launch();
      }
    }, 500);
  }
  const watches = ["backend", "frontend"].map((dir) =>
    fs.watch(path.join(repo, dir), { recursive: true }, (_, file) => {
      if (file && !/\.(?:mjs|cjs|js|css|html|json)$/i.test(file)) return;
      if (file && /^assets[\\/](?:places|dvr|social)[\\/]/i.test(file)) return;
      restart();
    }),
  );
  function stop() {
    closing = true;
    clearTimeout(debounce);
    clearInterval(poll);
    for (const watcher of watches) watcher.close();
    child?.kill();
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  console.log(
    "LIVE • Zmiana kodu restartuje serwer. F5 przywraca sesję. Git " +
      (auto ? "co 20 s" : "wyłączony"),
  );
  launch();
  if (auto)
    poll = setInterval(async () => {
      if (pulling || closing) return;
      pulling = true;
      try {
        if (await update()) pending = true;
      } catch {
        console.warn(
          "LIVE • Nie udało się zaktualizować gałęzi. Sprawdź Git, upstream i sieć.",
        );
      } finally {
        pulling = false;
        if (pending && !closing) restart();
      }
    }, 20000);
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  start();

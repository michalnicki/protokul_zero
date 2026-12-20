import { createPortal, placeFigure, socialBadge } from "./social.js";
import { createMonitoring } from "./dvr.js";
import { room, navigation, frame, threads, highlights } from "./desk.js";
import { mount, unmount } from "./atlas.js";
const $ = (q) => document.querySelector(q),
  val = (id) => $("#" + id)?.value,
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const btn = (a, t, cls = "") =>
  '<button data-do="' +
  esc(a) +
  '" class="' +
  cls +
  '">' +
  esc(t) +
  "</button>";
const opt = (v, t, selected = false) =>
  '<option value="' +
  esc(v) +
  '" ' +
  (selected ? "selected" : "") +
  ">" +
  esc(t) +
  "</option>";
const select = (id, html) => '<select id="' + id + '">' + html + "</select>";
const date = (x) =>
  new Date(x).toLocaleString("pl-PL", {
    timeZone: "Europe/Warsaw",
    dateStyle: "short",
    timeStyle: "short",
  });
let s,
  c,
  session = JSON.parse(localStorage.getItem("m04") || "null"),
  ws,
  tab = "Dyżurka",
  chosen,
  docId,
  placeId,
  selected,
  results = [],
  map,
  inst,
  act,
  notice,
  reply,
  submitting = false;
const pages = [
  "Dyżurka",
  "Akta",
  "Tablica",
  "Mapa",
  "Intranet",
  "Instytucje",
  "Rozmowy",
  "Wniosek",
  "Po Drodze",
  "Notatnik",
  "Odprawa",
];
const err = (e) => {
  const el = $("[role=alert]");
  el.textContent = e.message;
  el.hidden = false;
  clearTimeout(notice);
  notice = setTimeout(() => (el.hidden = true), 5000);
};
async function api(path, body, method, raw = false) {
  const res = await fetch("/api/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + session?.token,
      "X-Campaign-Id": session?.campaignId || "",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (raw && res.ok) return res;
  const j = await res.json();
  if (!res.ok) throw Error(j.error);
  return j;
}
function connect() {
  const sock = (ws = new WebSocket(
    location.origin.replace(/^http/, "ws") + "/ws",
  ));
  sock.onopen = () => sock.send(JSON.stringify(session));
  sock.onmessage = (e) => {
    const v = JSON.parse(e.data);
    if (!s || v.revision > s.revision) {
      s = v;
      if (!submitting) render(true);
    }
  };
  sock.onclose = (e) => {
    if (session && e.code !== 1008) setTimeout(connect, 900);
    else if (e.code === 1008) err(Error("Sesja niedostępna. Dołącz ponownie."));
  };
}
async function start(id) {
  const body = {
    name: val("name"),
    profileId: val("profile"),
    sandbox: id === "sandbox",
    tutorialEnabled: id === "tutorial",
    weather: val("weather"),
    events: [
      $("#derby").checked ? "DERBY_MATCH_DAY" : "",
      $("#repair").checked ? "ESTAKADA_REPAIR" : "",
    ],
    excludeCompleted: $("#exclude").checked,
  };
  if (id !== "join" && $("#exclusions")) {
    body.previous = JSON.parse(localStorage.getItem("m04-previous"));
    body.exclusions = Object.fromEntries(
      [...document.querySelectorAll("#exclusions select")].map((e) => [
        e.id,
        e.value,
      ]),
    );
  }
  const j = await api(
    id === "join" ? "campaigns/" + val("room").trim() + "/join" : "campaigns",
    body,
  );
  session = { token: j.token, campaignId: j.state.campaignId };
  localStorage.setItem("m04", JSON.stringify(session));
  s = j.state;
  render();
  connect();
}
const profiles = await api("profiles");
$("#profile").innerHTML =
  opt("", "Przydziel wolny profil") +
  profiles.profiles.map((x) => opt(x.id, x.title)).join("");
$("#profile").onchange = () => {
  const profile = profiles.profiles.find((x) => x.id === val("profile"));
  $("#role-info").innerHTML = profile
    ? "<p>" +
      esc(profile.bio) +
      "</p><b>" +
      esc(profile.advantage) +
      "</b><br>" +
      esc(profile.drawback)
    : "";
};
for (const id of ["join", "tutorial", "road", "sandbox"])
  $("#" + id).onclick = () => start(id).catch(err);
async function post(path, body = {}, method) {
  const j = await api(path, { caseId: c.id, ...body }, method);
  if (j.state && j.state.revision >= s.revision) s = j.state;
  return j.result;
}
const blocks = () => s.board.evidenceBlocks.filter((b) => b.caseId === c.id);
const blockOpts = () =>
  blocks()
    .map((b) => opt(b.id, b.playerLabel))
    .join("");
const slot = (id, title) =>
  "<label>" +
  title +
  select(id, opt("", "Wybierz materiał") + blockOpts()) +
  "</label>";
let seenReports = 0;
const list = (x) => x.map((t) => "<p>" + esc(t) + "</p>").join("");
const boardItems = () =>
  [...s.board.pinnedItems, ...blocks()].filter((x) => x.caseId === c.id);
const boardLinks = () => {
  const ids = new Set(boardItems().map((x) => x.id));
  return s.board.links.filter((l) => ids.has(l.from) && ids.has(l.to));
};
let moving = false,
  layout;
function mountCards() {
  layout?.disconnect();
  const grid = $(".pins .grid");
  if (!grid) return;
  const items = boardItems(),
    links = boardLinks(),
    cards = [...grid.querySelectorAll("article")];
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const position = (node, x, y) => {
    node.style.left = x * (grid.clientWidth - node.offsetWidth) + "px";
    node.style.top = y * (grid.clientHeight - node.offsetHeight) + "px";
  };
  function arrange() {
    if (moving) return;
    const cols = Math.max(1, Math.floor(grid.clientWidth / 215));
    const h = Math.max(142, ...cards.map((x) => x.offsetHeight + 24));
    grid.style.height =
      Math.max(270, Math.ceil(cards.length / cols) * h + 28) + "px";
    cards.forEach((card, j) => {
      const item = items[j];
      position(
        card,
        item.x ?? (cols === 1 ? 0 : (j % cols) / (cols - 1)),
        item.y ??
          (12 + h * Math.floor(j / cols)) /
            (grid.clientHeight - card.offsetHeight),
      );
    });
  }
  arrange();
  threads(links);
  const elements = new Map(cards.map((x) => [x.dataset.item, x]));
  function draw() {
    grid.querySelectorAll("line").forEach((line, j) => {
      const link = links[j];
      for (const [key, num] of [
        ["from", 1],
        ["to", 2],
      ]) {
        const node = elements.get(link[key]);
        line.setAttribute("x" + num, node.offsetLeft + node.offsetWidth / 2);
        line.setAttribute("y" + num, node.offsetTop + 2);
      }
    });
  }
  layout = new ResizeObserver(() => {
    arrange();
    draw();
  });
  layout.observe(grid);
  for (const card of cards) {
    if (c.closed) continue;
    card.onpointerdown = (e) => {
      if (moving || submitting || e.button !== 0 || e.target.closest("button"))
        return;
      e.preventDefault();
      const bounds = card.getBoundingClientRect(),
        dx = e.clientX - bounds.left,
        dy = e.clientY - bounds.top;
      let point;
      moving = true;
      card.classList.add("held");
      card.setPointerCapture(e.pointerId);
      card.onpointermove = (ev) => {
        const area = grid.getBoundingClientRect();
        point = {
          x: clamp(
            (ev.clientX - area.left - dx) /
              Math.max(1, grid.clientWidth - card.offsetWidth),
          ),
          y: clamp(
            (ev.clientY - area.top - dy) /
              Math.max(1, grid.clientHeight - card.offsetHeight),
          ),
        };
        position(card, point.x, point.y);
        draw();
      };
      card.onpointerup = card.onpointercancel = async (ev) => {
        card.onpointermove = card.onpointerup = card.onpointercancel = null;
        card.classList.remove("held");
        try {
          if (point && ev.type === "pointerup")
            await post("board/move", { id: card.dataset.item, ...point });
        } catch (e) {
          err(e);
        } finally {
          moving = false;
          if (grid.isConnected) {
            const item = boardItems().find((x) => x.id === card.dataset.item);
            if (item)
              Object.assign(
                items.find((x) => x.id === item.id),
                item,
              );
            arrange();
            draw();
          }
        }
      };
    };
  }
}
function selectMaterial(key) {
  const box = $("#show");
  if (!box) return;
  if (key) box.value = key;
  for (const tile of document.querySelectorAll("[data-material]"))
    tile.setAttribute(
      "aria-pressed",
      String(tile.dataset.material === box.value),
    );
}
const laptop = () =>
  '<div class="laptop">' +
  btn("page:4", "Intranet", tab === "Intranet" ? "primary" : "") +
  btn("monitor", "Monitoring", tab === "Monitoring" ? "primary" : "") +
  btn("page:6", "Rozmowy", tab === "Rozmowy" ? "primary" : "") +
  "</div>";
const portal = createPortal({
  api,
  err,
  notify,
  async markRead(portalRevision) {
    await post("social/mark-read", { portalRevision });
    render(true);
  },
  async save(postId, caseId) {
    const result = await post("social/save-evidence", { postId, caseId });
    render(true);
    return result;
  },
  open(id) {
    docId = id;
    return run("page:1");
  },
});
const monitor = createMonitoring({
  api,
  esc,
  err,
  notify,
  placeFigure,
  async write(path, body, method) {
    const result = await post(path, body, method);
    render(true);
    return result;
  },
  openDoc(id) {
    docId = id;
    return run("page:1");
  },
  openLive() {
    return run("monitor:live");
  },
});
function render(remote = false) {
  if (remote && moving) return;
  const wait = val("wait");
  $("#station").hidden = false;
  $("#lobby").hidden = true;
  c =
    s.cases.find((x) => x.id === chosen) ||
    (s.sandbox ? s.cases.find((x) => !x.closed) : null) ||
    s.cases.at(-1);
  chosen = c.id;
  const me = s.team.players.find((x) => x.id === s.playerId);
  const [day, hour] = date(s.clock.isoNow).split(", ");
  $("header").innerHTML =
    '<div class="brand"><b>PROTOKÓŁ <span>ZERO</span></b><small>Gdańsk / Wrzeszcz</small></div>' +
    '<div class="case">' +
    select(
      "case",
      s.cases
        .map((x) => opt(x.id, (x.closed ? "✓ " : "") + x.title, c === x))
        .join(""),
    ) +
    "</div>" +
    '<div class="clock"><time>' +
    esc(hour) +
    "</time><small>" +
    esc(day) +
    " · " +
    esc(s.weather) +
    "</small></div>" +
    '<div class="pace">' +
    select(
      "wait",
      [
        [0, "Do meldunku"],
        [15, "15 minut"],
        [60, "1 godzina"],
        [360, "6 godzin"],
        [720, "12 godzin"],
        [2160, "36 godzin"],
        [2880, "2 dni"],
      ]
        .map(([m, t]) => opt(m, t))
        .join(""),
    ) +
    btn("ready", me?.ready ? "Cofnij gotowość" : "Gotowość", "primary") +
    "</div>" +
    btn(
      "team",
      "Zespół · " +
        s.team.players.length +
        "/8" +
        (s.pendingActions.length
          ? "  •  " + s.pendingActions.length + " w toku"
          : ""),
      s.reports.length > seenReports ? "team new" : "team",
    );
  $("#wait").setAttribute("aria-label", "Czas oczekiwania");
  $("#case").setAttribute("aria-label", "Aktywna sprawa");
  if (remote && wait) $("#wait").value = wait;
  $("nav").innerHTML =
    navigation(pages, tab) +
    '<button id="reports" data-do="reports"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h20v14H2zM2 5l10 8L22 5"/></svg>Meldunki</button>';
  for (const id of [2, 5, 6, 9]) $('nav [data-do="page:' + id + '"]')?.remove();
  $("nav [data-do='page:4']").lastChild.textContent = "Laptop";
  socialBadge(s.unread_social_count);
  $("nav").insertAdjacentHTML(
    "afterbegin",
    btn("menu", "Narzędzia", "collapse"),
  );
  const expanded = $("#right details")?.open;
  $("#right").innerHTML =
    btn("hide", "Zamknij ×", "dismiss") +
    "<h2>Zespół</h2><small>Pojazdy służbowe · " +
    s.team.fieldVehiclesTotal +
    "</small>" +
    list(
      s.team.players.map(
        (p) =>
          (p.afk ? "○ " : p.ready ? "✓ " : "• ") + p.name + " · " + p.profile,
      ),
    ) +
    list(
      s.team.npcSupport.map(
        (n) =>
          n.name +
          " · " +
          ({
            FRESH: "w pełni sił",
            TIRED: "zmęczenie",
            EXHAUSTED: "wyczerpanie",
          }[n.fatigue] || n.fatigue),
      ),
    ) +
    btn("afk", me?.afk ? "Wracam" : "Zaraz wracam") +
    btn("out", "Zmień służbę") +
    "<details " +
    (expanded ? "open" : "") +
    "><summary>Kod dołączenia</summary><p>" +
    s.campaignId +
    "</p></details><hr><small>W TOKU</small>" +
    list(
      s.pendingActions.map(
        (a) =>
          (s.cases.find((x) => x.id === a.caseId)?.title || "") +
          " · " +
          a.label +
          " · " +
          date(a.endIso),
      ),
    ) +
    '<hr><small id="messages">MELDUNKI</small>' +
    (s.reports.length ? "" : "<p>Brak nowych meldunków.</p>") +
    s.reports
      .slice(0, 6)
      .map(
        (x) =>
          "<p><time>" + date(x.date) + "</time><br>" + esc(x.text) + "</p>",
      )
      .join("");
  if (tab === "Po Drodze" && $("#social")) return portal.update(s, c);
  if (remote && tab === "Monitoring" && $("#monitor") && monitor.update(c))
    return;
  if (
    remote &&
    (["Akta", "Wniosek", "Instytucje", "Intranet", "Notatnik"].includes(tab) ||
      (tab === "Tablica" && val("link"))) &&
    $("main").children.length
  )
    return;
  const index = tab === "Monitoring" ? 4 : pages.indexOf(tab);
  const main = $("main");
  const same =
    main.dataset.page === String(index) &&
    main.dataset.case === chosen &&
    main.dataset.tab === tab;
  const scroll =
    same && (tab !== "Akta" || val("doc") === docId)
      ? $(".surface")?.scrollTop
      : 0;
  const keep =
    same && tab === "Mapa"
      ? [val("actor"), $("#transit")?.checked, val("hours")]
      : [];
  unmount(!same);
  monitor.dispose();
  main.dataset.page = index;
  main.dataset.tab = tab;
  main.dataset.case = chosen;
  const top =
    '<div class="heading"><h2>' +
    esc(tab) +
    "</h2>" +
    btn("page:0", "Biuro  ×", "back") +
    "</div>";
  if (!index) {
    main.innerHTML =
      room() +
      '<section class="brief"><small>Dyżurka</small><h2>' +
      esc(c.title) +
      "</h2>" +
      btn("page:10", "Otwórz odprawę", "briefing") +
      (c.tier === "TUTORIAL" && c.closed
        ? btn("dispatch:SLICE", "Rozpocznij S-01", "primary")
        : "") +
      (s.pendingActions.length
        ? "<p>" +
          esc(s.pendingActions[0].label) +
          " · " +
          date(s.pendingActions[0].endIso) +
          "</p>"
        : "") +
      "</section>";
  } else {
    main.innerHTML = frame(index, top + screen());
    if (index === 8) portal.mount($("#social"), s, c);
    if (index === 1 && $("#recordCopy"))
      monitor.preview(
        $("#recordCopy"),
        c,
        c.documents.find((x) => x.id === docId),
      );
    if (tab === "Monitoring") monitor.mount($("#monitor"), c);
    if (scroll) $(".surface").scrollTop = scroll;
    if (index === 3) {
      if (keep[0] !== undefined && $("#actor")) {
        $("#actor").value = keep[0];
        $("#transit").checked = keep[1];
        $("#hours").value = keep[2];
      }
      const points = map?.places || c.locations;
      monitor.map(points, placeId, mount, unmount, (id) => {
        placeId = id;
        render();
      });
    }
  }
  highlights(blocks(), docId);
  mountCards();
  selectMaterial();
  if ($(".dialogue")) $(".dialogue").scrollTop = $(".dialogue").scrollHeight;
  if (!same) {
    main.scrollTop = 0;
    $("nav [aria-current]")?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }
}
function screen() {
  if (tab === "Monitoring")
    return laptop() + '<section id="monitor"></section>';
  if (tab === "Notatnik")
    return (
      '<small>Prywatne zapiski</small><textarea rows="7" id="notes" placeholder="Zapisz własne spostrzeżenia…" maxlength="8000">' +
      esc(sessionStorage.getItem("notes" + s.playerId) ?? s.notes) +
      "</textarea>" +
      btn("notes", "Zapisz notatkę", "primary")
    );
  if (tab === "Odprawa")
    return (
      "<h3>" +
      esc(c.title) +
      "</h3>" +
      '<p class="dates">' +
      esc(c.phase) +
      " · " +
      date(c.start) +
      (c.deadline ? " · Termin " + date(c.deadline) : "") +
      "</p>" +
      (c.intro ? "<blockquote>" + esc(c.intro) + "</blockquote>" : "") +
      btn("page:1", "Otwórz akta", "primary") +
      btn("page:9", "Notatnik") +
      (s.sandbox
        ? "<h3>Sprawy zespołu</h3>" +
          s.cases
            .filter((x) => !x.closed)
            .map((x) =>
              btn(
                "case:" + x.id,
                x.title + (x.deadline ? " · " + date(x.deadline) : ""),
              ),
            )
            .join("")
        : c.tier === "TUTORIAL" && !c.closed
          ? ""
          : "<hr><h3>Kolejne zgłoszenie</h3>" +
            (c.tier === "TUTORIAL" && c.closed
              ? btn("dispatch:SLICE", "Rozpocznij S-01", "primary")
              : "") +
            btn("dispatch:MAIN", "Główne") +
            btn("dispatch:SIDE", "Poboczne") +
            btn("dispatch:MICRO", "Mikrointerwencja")) +
      (c.micro
        ? "<article><p>" +
          esc(c.micro.brief) +
          "</p><small>" +
          c.micro.minutes +
          " min</small>" +
          (c.micro.resolution
            ? "<p>" + esc(c.micro.resolution) + "</p>"
            : c.micro.choices
                .map((x, j) => btn("micro:" + j, x.label))
                .join("") || "<p>Interwencja w toku</p>") +
          "</article>"
        : "") +
      "<hr><h3>Komunikacja</h3>" +
      btn("statement", "Przekaż komunikat prasie") +
      btn("family", "Powiadom rodzinę") +
      "<hr><h3>Dziennik służby</h3>" +
      (list(s.reports.map((r) => date(r.date) + " • " + r.text)) ||
        "<p>Brak nowych meldunków.</p>") +
      "<details><summary>Węzły miasta</summary>" +
      list(
        Object.entries(s.cityNodes).map(
          ([k, v]) => k.replaceAll("_", " ") + " · " + v,
        ),
      ) +
      "</details>"
    );
  if (tab === "Akta") {
    const d = c.documents.find((x) => x.id === docId) || c.documents[0];
    if (!d) return "<p>Brak dokumentów w aktach.</p>";
    docId = d.id;
    selected = null;
    return (
      '<div class="docpick"><small>Karta ' +
      (c.documents.indexOf(d) + 1) +
      " / " +
      c.documents.length +
      "</small>" +
      select(
        "doc",
        c.documents.map((x) => opt(x.id, x.title, x === d)).join(""),
      ) +
      '</div><article id="paper" class="doc-sheet active ' +
      (d.template === "paragon_fiskalny" ? "receipt" : "") +
      '">' +
      esc(d.text) +
      "</article>" +
      placeFigure(d.photo, d.title) +
      (d.capture ? '<div id="recordCopy"></div>' : "") +
      '<div class="sticky"><input id="label" placeholder="Własna etykieta" maxlength="180">' +
      btn("mark", "Zakreśl", "primary") +
      btn("pin", "Przypnij") +
      "</div><small>Zaznacz tekst i nadaj mu etykietę. Na tablicy · " +
      blocks().length +
      "</small>"
    );
  }
  if (tab === "Tablica") {
    const items = boardItems(),
      name = (b) => b?.playerLabel || b?.title,
      find = (id) => name(items.find((x) => x.id === id));
    const options = items.map((x) => opt(x.id, name(x))).join("");
    return (
      (items.length
        ? ""
        : "<p>Przypnij dokument, zakreśl fragment akt lub dodaj osobę z rozmowy.</p>" +
          btn("page:1", "Otwórz akta")) +
      '<div class="grid">' +
      items
        .map(
          (x) =>
            '<article data-item="' +
            esc(x.id) +
            '"><small>' +
            esc(name(x)) +
            "</small><p>" +
            esc(x.quote) +
            "</p>" +
            (x.docId ? btn("read:" + x.docId, "Źródło") : "") +
            "</article>",
        )
        .join("") +
      "</div>" +
      (items.length < 2
        ? ""
        : "<h3>Powiązania</h3>" +
          list(
            boardLinks().map(
              (x) => find(x.from) + " ↔ " + find(x.to) + " • " + x.label,
            ),
          ) +
          select("from", options) +
          select("to", options) +
          '<input id="link" placeholder="Hipoteza">' +
          btn("link", "Połącz"))
    );
  }
  if (tab === "Intranet")
    return (
      laptop() +
      "<small>Wyszukiwanie w rejestrach</small>" +
      select("db", s.databases.map((x) => opt(x, x)).join("")) +
      '<input id="query" placeholder="Nazwisko, numer, firma lub hasło">' +
      btn("search", "Szukaj", "primary") +
      '<div id="results"></div><hr><h3>Meldunki z terenu</h3>' +
      btn("page:3", "Wybierz miejsce") +
      s.reports
        .filter((r) => /DVR|kamer|nagrań/i.test(r.text))
        .map(
          (r) =>
            "<article><small>" +
            date(r.date) +
            "</small><p>" +
            esc(r.text) +
            "</p></article>",
        )
        .join("")
    );
  if (tab === "Instytucje") {
    const i = c.institutions.find((x) => x.id === inst);
    if (!i?.present) return btn("page:3", "Wybierz placówkę na mapie");
    const a = i.actions.find((x) => x.id === act) || i.actions[0];
    act = a.id;
    return (
      "<h3>" +
      esc(i.name) +
      "</h3>" +
      btn("page:3", "Mapa") +
      "<p>" +
      esc(i.description) +
      "</p>" +
      select(
        "act",
        i.actions.map((x) => opt(x.id, x.label, x === a)).join(""),
      ) +
      "<article><small>KARTA RYZYKA</small><h3>" +
      esc(i.name) +
      "</h3>" +
      esc(
        { OVERT: "Działanie jawne", COVERT: "Działanie niejawne" }[
          a.visibility
        ] || a.visibility,
      ) +
      " · " +
      a.range.map((x) => Number(x.toFixed(2))).join("–") +
      " h · wymagane materiały × " +
      a.required +
      "<p>Fałszywy alarm • " +
      esc(
        Object.entries(a.penalty)
          .map(([k, v]) => k.replaceAll("_", " ") + " " + v)
          .join(", ") || "brak kary",
      ) +
      '</p></article><input id="target" placeholder="Osoba, miejsce lub przedmiot">' +
      blocks()
        .map(
          (x) =>
            '<label><input type="checkbox" name="evidence" value="' +
            x.id +
            '"> ' +
            esc(x.playerLabel) +
            "</label>",
        )
        .join("") +
      btn("request", "Wyślij wniosek", "primary")
    );
  }
  if (tab === "Rozmowy") {
    const i = s.interview;
    if (i && i.caseId !== c.id)
      return laptop() + btn("page:6", "Wróć do rozmowy");
    if (!i)
      return (
        laptop() +
        (!c.people.length ? "<p>Brak dostępnych rozmówców.</p>" : "") +
        (reply ? "<blockquote>" + esc(reply) + "</blockquote>" : "") +
        c.people
          .map(
            (x) =>
              "<article><h3>" +
              esc(x.name) +
              "</h3>" +
              (x.closed
                ? "Odmowa składania wyjaśnień"
                : btn("talk:" + x.index, "Rozmawiaj")) +
              btn("person:" + x.index, "Przypnij") +
              "</article>",
          )
          .join("")
      );
    const materials = [
      ...blocks().map((x) => [x.id, x.playerLabel, x.quote]),
      ...c.documents.map((x) => ["doc:" + x.id, x.title, x.text]),
    ];
    return (
      laptop() +
      '<section class="conversation"><h3>' +
      esc(i.name) +
      "</h3><small>" +
      (i.mode === "ROZPYTANIE" ? "Rozpytanie" : "Protokół • art. 233 KK") +
      " · " +
      (i.trust < 0
        ? "Nieufność"
        : i.trust === 0
          ? "Dystans"
          : i.trust === 1
            ? "Ostrożność"
            : "Otwartość") +
      " · " +
      i.participants.length +
      '/2</small><div class="dialogue">' +
      i.lines
        .map(
          (line, j) =>
            '<p class="' +
            (i.speakers?.[j] === "officer" ? "said" : "heard") +
            '"><b>' +
            (i.speakers?.[j] === "officer" ? "Zespół" : esc(i.name)) +
            "</b>" +
            esc(line) +
            "</p>",
        )
        .join("") +
      "</div></section>" +
      (i.mode === "ROZPYTANIE"
        ? btn("switch-mode", "Do protokołu • art. 233")
        : "") +
      '<div class="stack">' +
      i.options.map((x, j) => btn("ask:" + j, x)).join("") +
      '</div><div class="materials">' +
      materials
        .map(
          ([id, label, body]) =>
            '<button type="button" data-material="' +
            esc(id) +
            '"><b>' +
            esc(label) +
            "</b><span>" +
            esc(body?.slice(0, 105)) +
            "</span></button>",
        )
        .join("") +
      "</div>" +
      select("show", materials.map(([id, label]) => opt(id, label)).join("")) +
      btn("present", "Wyłóż kartę", "primary") +
      btn("close", "Zakończ rozmowę")
    );
  }
  if (tab === "Wniosek") {
    const r = c.result;
    if (c.micro) return btn("page:10", "Otwórz zgłoszenie");
    if (
      !c.closed &&
      !c.institutions.find((x) => x.id === "INST_PROKURATURA")?.present
    )
      return (
        "<p>Złożenie wniosku wymaga obecności w prokuraturze.</p>" +
        btn("page:3", "Mapa")
      );
    return (
      (r
        ? '<article id="decision"><small>' +
          esc(r.grade) +
          "</small><p>" +
          esc(r.message) +
          "</p></article>" +
          r.balances
            .map(
              ([k, v]) =>
                '<article class="balance"><h3>' +
                k +
                "</h3>" +
                esc(v) +
                "</article>",
            )
            .join("")
        : "") +
      (c.closed
        ? ""
        : '<label>1 • Osoba i czyn<input id="person" placeholder="Imię i nazwisko"><input id="charge" placeholder="Zarzucany czyn"></label>' +
          slot("act2", "2 • Sprawstwo lub obecność") +
          slot("act3", "3 • Obalenie linii obrony") +
          slot("act4", "4 • Motyw lub powiązanie (opcjonalne)") +
          btn("submit", "Przekaż Zalewskiej", "primary") +
          (r ? btn("force", "Wyślij mimo ryzyka") : ""))
    );
  }
  if (tab === "Po Drodze") return '<div id="social"></div>';
  if (tab === "Mapa") return mapScreen();
}
function stationList() {
  const i = c.institutions.find((x) => x.id === inst);
  return (
    '<section class="stations"><label>Placówka' +
    select(
      "inst",
      opt("", "Wybierz instytucję") +
        c.institutions.map((x) => opt(x.id, x.name, x === i)).join(""),
    ) +
    "</label>" +
    (i
      ? "<div><small>" +
        esc(i.present ? "Na miejscu" : "Punkt obsługi · symulacja") +
        "</small>" +
        (i.present
          ? btn("page:5", "Czynności na miejscu", "primary") +
            (i.id === "INST_PROKURATURA"
              ? btn("page:7", "Wniosek końcowy")
              : "")
          : btn("travel", "Jedź do placówki", "primary")) +
        "</div>"
      : "") +
    "</section>"
  );
}
function mapScreen() {
  const points = map?.places || c.locations;
  const dest = points.find((p) => p.poi_id === placeId) || points[0];
  placeId = dest?.poi_id;
  return (
    stationList() +
    '<div class="filters">' +
    select(
      "city",
      opt("", "Miasto") +
        (map?.cities || []).map((x) => opt(x, x, x === map.city)).join(""),
    ) +
    select(
      "category",
      opt("", "Kategoria") +
        (map?.categories || [])
          .map((x) => opt(x, x, x === map.category))
          .join(""),
    ) +
    '<input placeholder="Miejsce" id="q" value="' +
    esc(map?.q) +
    '">' +
    btn("places", "Szukaj") +
    btn("local", "Miejsca sprawy") +
    '<label class="camera-switch"><input type="checkbox" id="liveLayer"> Kamery miejskie (LIVE)</label>' +
    "</div>" +
    '<div class="mapgrid"><div><div id="atlas"></div><div class="maptools"><label><input id="streets" type="checkbox"> Ulice online</label><small id="tileStatus"></small><button id="fit">Pokaż całość</button></div></div><div class="travel">' +
    select(
      "dest",
      points
        .map((p) =>
          opt(
            p.poi_id,
            p.name.endsWith(" · " + p.city) ? p.name : p.name + " · " + p.city,
            dest === p,
          ),
        )
        .join(""),
    ) +
    (dest
      ? '<div id="placePhoto"></div>' +
        "<p>" +
        esc(dest.district) +
        " • " +
        esc(dest.bts_sector) +
        (dest.offline ? " · symulacja offline" : "") +
        "</p>" +
        select(
          "actor",
          opt("", "Osobiście") +
            s.team.npcSupport.map((x) => opt(x.id, x.name)).join(""),
        ) +
        '<label><input type="checkbox" id="transit"> Komunikacją miejską</label>' +
        btn("field:quiet", "Cicha wizyta", "primary") +
        btn("field:sirens", "Patrol na kogutach") +
        btn("field:inspect", "Oględziny") +
        btn("field:camera", "Sprawdź DVR") +
        (dest.hasCamera ? btn("monitor:archive", "Archiwum DVR") : "") +
        btn("field:observe", "Obserwacja") +
        select(
          "hours",
          [1, 4, 8, 12, 16].map((x) => opt(x, x + " h")).join(""),
        ) +
        btn("field:rest", "Odpoczynek") +
        (c.tier === "TUTORIAL" && dest.poi_id === c.locations[0]?.poi_id
          ? btn("field:owner", "Poproś właściciela o wydanie rzeczy")
          : "")
      : "Brak wyników") +
    "</div></div>"
  );
}
document.addEventListener("selectionchange", () => {
  const sel = getSelection(),
    el = $("#paper");
  if (
    el &&
    sel.rangeCount &&
    !sel.isCollapsed &&
    sel.anchorNode === el.firstChild &&
    sel.focusNode === el.firstChild
  ) {
    const r = sel.getRangeAt(0);
    selected = {
      docId,
      startOffset: r.startOffset,
      endOffset: r.endOffset,
      quote: r.toString(),
    };
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "notes")
    sessionStorage.setItem("notes" + s.playerId, e.target.value);
});
document.addEventListener("change", (e) => {
  const id = e.target.id,
    v = e.target.value;
  if (id === "exclude") {
    for (const item of document.querySelectorAll("#exclusions select"))
      item.value = e.target.checked ? "case" : "all";
    return;
  }
  if (id === "show") return selectMaterial();
  if (id === "case") {
    inst = act = placeId = docId = null;
    chosen = v;
    tab = "Dyżurka";
    map = null;
    reply = null;
  } else if (id === "doc") docId = v;
  else if (id === "dest") {
    placeId = v;
    inst = null;
  } else if (id === "inst") {
    inst = v;
    const site = c.institutions.find((i) => i.id === inst)?.site;
    if (site) {
      placeId = site;
      map = { ...map, places: map.all.filter((x) => x.poi_id === site) };
      unmount(true);
    }
    act = null;
  } else if (id === "act") act = v;
  else return;
  render();
});
async function run(action) {
  const previousReports = s.reports.length;
  const [op, v] = action.split(":"),
    me = s.team.players.find((x) => x.id === s.playerId);
  if (op === "menu") {
    $("nav").classList.toggle("expanded");
    return;
  }
  $("nav").classList.remove("expanded");
  if (op === "team" || op === "reports") {
    seenReports = s.reports.length;
    $(".team").classList.remove("new");
    $("#right").showModal();
    $("#right").scrollTop = 0;
    if (op === "reports") $("#messages").scrollIntoView();
    return;
  }
  if (op === "hide") {
    $("#right").close();
    return;
  }
  if (op === "out") {
    localStorage.setItem("m04-previous", JSON.stringify(session));
    session = null;
    localStorage.removeItem("m04");
    ws?.close();
    location.reload();
    return;
  }
  if (op === "case") {
    chosen = v;
    docId = inst = act = placeId = reply = null;
    map = null;
  }
  if (op === "monitor") {
    if (v === "archive") monitor.chooseArchive(placeId);
    tab = "Monitoring";
    map = null;
  }
  if (op === "page") {
    if (pages[v] === "Mapa") {
      const data = await api("places");
      map = { ...data, all: data.places, places: c.locations };
      placeId = null;
      inst = null;
    } else map = null;
    tab = pages[v];
    reply = null;
    if (tab === "Rozmowy" && s.interview) chosen = s.interview.caseId;
  }
  if (op === "notes") {
    await post("notes", { text: val("notes") });
    sessionStorage.removeItem("notes" + s.playerId);
  }
  if (op === "dispatch") {
    await post("dispatch", { tier: v });
    chosen = s.cases.at(-1).id;
  }
  if (op === "ready" || op === "afk")
    await post("campaigns/" + s.campaignId + "/ready", {
      ready: op === "ready" && !me.ready,
      afk: op === "afk" && !me.afk,
      minutes: +val("wait") || null,
    });
  if (op === "statement" || op === "family")
    await post("statement", { family: op === "family" });
  if (op === "read") {
    docId = v;
    chosen = s.cases.find((x) => x.documents.some((d) => d.id === v)).id;
    tab = "Akta";
  }
  if (op === "mark") {
    if (!selected) throw Error("Zaznacz tekst w dokumencie");
    await post("board/evidence-blocks", {
      ...selected,
      playerLabel: val("label"),
    });
  }
  if (op === "pin" || op === "person")
    await post("board/pin", op === "pin" ? { docId } : { index: +v });
  if (op === "link")
    await post("board/links", {
      from: val("from"),
      to: val("to"),
      label: val("link"),
    });
  if (op === "search") {
    results = await post("intranet/query", {
      database: val("db"),
      query: val("query"),
    });
    $("#results").innerHTML =
      results
        .map(
          (x) =>
            "<article><small>" +
            esc(x.status) +
            "</small><h3>" +
            esc(x.name) +
            "</h3>" +
            esc(x.details) +
            "</article>",
        )
        .join("") || "Brak wpisów";
    return;
  }
  if (op === "request" || op === "ack") {
    const warning = c.institutions.find((x) => x.id === inst).warning;
    if (op === "request" && warning) {
      $("#modal").innerHTML =
        "<small>IWONA MAJER</small><p>" +
        esc(warning) +
        "</p>" +
        btn("ack", "Potwierdzam", "primary") +
        btn("cancel", "Wróć");
      $("#modal").showModal();
      return;
    }
    $("#modal").close();
    await post("institutions/request", {
      institutionId: inst,
      actionId: act,
      target: val("target"),
      blocks: [...document.querySelectorAll("[name=evidence]:checked")].map(
        (e) => e.value,
      ),
      ack: op === "ack",
    });
  }
  if (op === "cancel") {
    $("#modal").close();
    return;
  }
  if (op === "loc") placeId = v;
  if (op === "places") {
    const f = { city: val("city"), category: val("category"), q: val("q") };
    inst = null;
    map = {
      all: map.all,
      ...(await api("places?" + new URLSearchParams(f))),
      ...f,
    };
  }
  if (op === "local") inst = null;
  if (op === "local")
    map = { ...map, places: c.locations, q: "", city: "", category: "" };
  if (["local", "places"].includes(op)) unmount(true);
  if (op === "micro")
    await post("micro/choose", { choiceId: c.micro.choices[+v].id });
  if (op === "travel")
    await post("field", {
      code: "quiet",
      poiId: c.institutions.find((x) => x.id === inst).site,
      transit: $("#transit")?.checked,
    });
  if (op === "field")
    await post("field", {
      code: v,
      poiId: placeId,
      delegate: val("actor"),
      hours: +val("hours"),
      transit: $("#transit")?.checked,
    });
  if (op === "talk") {
    reply = null;
    await post("interviews/start", { index: +v });
  }
  if (["ask", "switch-mode", "present", "close"].includes(op)) {
    const id = s.interview.id,
      key = val("show") || "";
    await post("interviews/" + id + "/" + op, {
      option: +v,
      ...(key.startsWith("doc:") ? { docId: key.slice(4) } : { blockId: key }),
    });
    reply = s.cases
      .find((x) => x.id === c.id)
      .documents.find((x) => x.id === id)?.text;
  }
  if (op === "submit" || op === "force")
    await post("cases/" + c.id + "/submit-indictment", {
      slot1_person_and_charge: { person: val("person"), charge: val("charge") },
      slot2_act_or_presence_block_id: val("act2"),
      slot3_alibi_rebuttal_block_id: val("act3"),
      slot4_motive_or_link_block_id: val("act4"),
      force: op === "force",
    });
  render();
  if (op === "ready" && s.reports.length > previousReports)
    notify("Nowy meldunek · otwórz panel zespołu");
}
document.addEventListener("click", async (e) => {
  const tile = e.target.closest("[data-material]");
  if (tile) return selectMaterial(tile.dataset.material);
  const el = e.target.closest("[data-do]");
  if (!el || submitting) return;
  submitting = true;
  try {
    await run(el.dataset.do);
    const message = {
      mark: "Fragment dodany do tablicy",
      pin: "Dokument przypięty",
      person: "Osoba przypięta",
      link: "Zapisano powiązanie",
      notes: "Zapisano notatkę",
      travel: "Wyjazd zaplanowany. Potwierdź gotowość.",
      field: "Zlecono czynność. Wybierz Gotowość, aby przesunąć czas.",
      ack: "Wysłano wniosek",
      request: "Wysłano wniosek",
      statement: "Przekazano komunikat",
      family: "Powiadomiono rodzinę",
    }[el.dataset.do.split(":")[0]];
    if (message && !$("#modal").open) notify(message);
  } catch (e) {
    err(e);
  } finally {
    submitting = false;
  }
});
if (session) connect();
else if (localStorage.getItem("m04-previous")) {
  const button = document.createElement("button");
  button.textContent = "Wznów poprzednią służbę";
  button.onclick = () => {
    localStorage.setItem("m04", localStorage.getItem("m04-previous"));
    location.reload();
  };
  $("#lobby section").append(button);
  const old = JSON.parse(localStorage.getItem("m04-previous"));
  fetch("/api/campaigns/" + old.campaignId + "/state", {
    headers: { Authorization: "Bearer " + old.token },
  })
    .then((r) => r.json())
    .then((data) => {
      const completed = data.cases?.filter((x) => x.closed) || [];
      if (completed.length)
        $("#exclude").parentNode.insertAdjacentHTML(
          "afterend",
          '<section id="exclusions">' +
            completed
              .map(
                (x) =>
                  "<label>" +
                  esc(x.title) +
                  select(
                    x.id,
                    opt("all", "Losuj ponownie") +
                      opt("case", "Wyklucz sprawę", $("#exclude").checked) +
                      (x.variantAvailable
                        ? opt("variant", "Wyklucz rozegrany wariant")
                        : ""),
                  ) +
                  "</label>",
              )
              .join("") +
            "</section>",
        );
    })
    .catch(err);
}

let hideStatus;
function notify(text) {
  const node = $("[role=status]");
  clearTimeout(hideStatus);
  node.textContent = text;
  node.hidden = false;
  hideStatus = setTimeout(() => (node.hidden = true), 3200);
}
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Escape" &&
    s &&
    !document.querySelector("dialog[open]") &&
    !submitting &&
    tab !== "Dyżurka"
  )
    run("page:0");
});

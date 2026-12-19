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
];
const err = (e) => {
  const el = $("[role=alert]");
  el.textContent = e.message;
  el.hidden = false;
  clearTimeout(notice);
  notice = setTimeout(() => (el.hidden = true), 5000);
};
async function api(path, body) {
  const res = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + session?.token,
      "X-Campaign-Id": session?.campaignId || "",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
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
for (const id of ["join", "tutorial", "road"])
  $("#" + id).onclick = () => start(id).catch(err);
async function post(path, body = {}) {
  const j = await api(path, { caseId: c.id, ...body });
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
const list = (x) => x.map((t) => "<p>" + esc(t) + "</p>").join("");
function render(remote = false) {
  const wait = val("wait");
  $("#station").hidden = false;
  $("#lobby").hidden = true;
  c = s.cases.find((x) => x.id === chosen) || s.cases.at(-1);
  chosen = c.id;
  const me = s.team.players.find((x) => x.id === s.playerId);
  $("header").innerHTML =
    "<b>PROTOKÓŁ ZERO<span>.</span></b><small>" +
    esc(s.weather) +
    " · " +
    s.team.fieldVehiclesTotal +
    " auta · " +
    s.team.players.length +
    "/8</small><time>" +
    date(s.clock.isoNow) +
    "</time>" +
    btn("out", "Zmień służbę");
  $("aside").innerHTML =
    "<small>TECZKA</small>" +
    select("case", s.cases.map((x) => opt(x.id, x.title, c === x)).join("")) +
    "<nav>" +
    pages
      .map((x, j) => btn("page:" + j, x, tab === x ? "active" : ""))
      .join("") +
    "</nav><hr><small>WSPÓLNY ZEGAR</small>" +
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
    btn("afk", me?.afk ? "Wracam" : "Odejdź • AFK");
  if (remote && wait) $("#wait").value = wait;
  $("#right").innerHTML =
    "<small>ZESPÓŁ</small>" +
    list(
      s.team.players.map(
        (p) => (p.afk ? "○ " : p.ready ? "✓ " : "• ") + p.name,
      ),
    ) +
    list(s.team.npcSupport.map((n) => n.name + " · " + n.fatigue)) +
    "<details><summary>Kod dołączenia</summary><p>" +
    s.campaignId +
    "</p></details><hr><small>W TOKU</small>" +
    list(s.pendingActions.map((a) => a.label + " · " + date(a.endIso))) +
    "<hr><small>MELDUNKI</small>" +
    s.reports
      .slice(0, 6)
      .map(
        (x) =>
          "<p><time>" + date(x.date) + "</time><br>" + esc(x.text) + "</p>",
      )
      .join("");
  if (
    remote &&
    ["Akta", "Wniosek", "Instytucje", "Intranet", "Mapa"].includes(tab) &&
    $("main").children.length
  )
    return;
  $("main").innerHTML =
    '<small class="tag">M04 &nbsp; / &nbsp; ' +
    esc(tab.toUpperCase()) +
    "</small><h2>" +
    esc(c.title) +
    "</h2>" +
    screen();
}
function screen() {
  if (tab === "Dyżurka")
    return (
      (c.intro ? "<blockquote>" + esc(c.intro) + "</blockquote>" : "") +
      btn("page:1", "Otwórz akta", "primary") +
      "<hr><h3>Odprawa</h3>" +
      btn("statement", "Przekaż komunikat prasie") +
      btn("family", "Powiadom rodzinę") +
      '<hr><h3>Prywatny notatnik</h3><textarea rows="4" id="notes" maxlength="8000">' +
      esc(sessionStorage.getItem("notes" + s.playerId) ?? s.notes) +
      "</textarea>" +
      btn("notes", "Zapisz notatkę") +
      (c.tier === "TUTORIAL" && !c.closed
        ? ""
        : "<hr><h3>Kolejne zgłoszenie</h3>" +
          (c.tier === "TUTORIAL" && c.closed
            ? btn("dispatch:SLICE", "Rozpocznij S-01", "primary")
            : "") +
          btn("dispatch:MAIN", "Główne") +
          btn("dispatch:SIDE", "Poboczne") +
          btn("dispatch:MICRO", "Mikrointerwencja")) +
      (c.tier === "MICRO" ? btn("micro", "Podejmij interwencję") : "") +
      "<hr><h3>Węzły miasta</h3>" +
      list(
        Object.entries(s.cityNodes).map(
          ([k, v]) => k.replaceAll("_", " ") + " · " + v,
        ),
      ) +
      "<hr><h3>Dziennik służby</h3>" +
      list(s.reports.map((r) => date(r.date) + " • " + r.text))
    );
  if (tab === "Akta") {
    const d = c.documents.find((x) => x.id === docId) || c.documents[0];
    if (!d) return "<p>Brak dokumentów w aktach.</p>";
    docId = d.id;
    selected = null;
    return (
      select(
        "doc",
        c.documents.map((x) => opt(x.id, x.title, x === d)).join(""),
      ) +
      '<article id="paper" class="doc-sheet active ' +
      (d.template === "paragon_fiskalny" ? "receipt" : "") +
      '">' +
      esc(d.text) +
      '</article><div class="sticky"><input id="label" placeholder="Własna etykieta" maxlength="180">' +
      btn("mark", "Zakreśl", "primary") +
      btn("pin", "Przypnij") +
      "</div><small>" +
      blocks().length +
      " na tablicy</small>"
    );
  }
  if (tab === "Tablica") {
    const items = [...s.board.pinnedItems, ...s.board.evidenceBlocks],
      name = (b) => b?.playerLabel || b?.title,
      find = (id) => name(items.find((x) => x.id === id));
    const options = items.map((x) => opt(x.id, name(x))).join("");
    return (
      '<div class="grid">' +
      items
        .map(
          (x) =>
            "<article><small>" +
            esc(name(x)) +
            "</small><p>" +
            esc(x.quote) +
            "</p>" +
            (x.docId ? btn("read:" + x.docId, "Źródło") : "") +
            "</article>",
        )
        .join("") +
      "</div><h3>Powiązania</h3>" +
      list(
        s.board.links.map(
          (x) => find(x.from) + " ↔ " + find(x.to) + " • " + x.label,
        ),
      ) +
      select("from", options) +
      select("to", options) +
      '<input id="link" placeholder="Hipoteza">' +
      btn("link", "Połącz")
    );
  }
  if (tab === "Intranet")
    return (
      select("db", s.databases.map((x) => opt(x, x)).join("")) +
      '<input id="query" placeholder="Nazwisko, numer, firma lub hasło">' +
      btn("search", "Szukaj", "primary") +
      '<div id="results"></div>'
    );
  if (tab === "Instytucje") {
    const i = s.institutions.find((x) => x.id === inst) || s.institutions[0],
      a = i.actions.find((x) => x.id === act) || i.actions[0];
    inst = i.id;
    act = a.id;
    return (
      select(
        "inst",
        s.institutions.map((x) => opt(x.id, x.name, i === x)).join(""),
      ) +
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
      esc(a.visibility) +
      " · " +
      a.range.map((x) => Number(x.toFixed(2))).join("–") +
      " h · minimum " +
      a.required +
      "<p>Fałszywy alarm • " +
      esc(
        Object.entries(a.penalty)
          .map(([k, v]) => k + " " + v)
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
    if (!i)
      return (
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
    return (
      "<small>" +
      esc(i.mode) +
      " • " +
      i.participants.length +
      "/2</small><blockquote>" +
      list(i.lines) +
      "</blockquote>" +
      (i.mode === "ROZPYTANIE"
        ? btn("switch-mode", "Do protokołu • art. 233")
        : "") +
      '<div class="stack">' +
      i.options.map((x, j) => btn("ask:" + j, x)).join("") +
      "</div>" +
      select(
        "show",
        blockOpts() +
          c.documents.map((x) => opt("doc:" + x.id, x.title)).join(""),
      ) +
      btn("present", "Wyłóż kartę", "primary") +
      btn("close", "Zakończ rozmowę")
    );
  }
  if (tab === "Wniosek") {
    const r = c.result;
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
  if (tab === "Po Drodze")
    return (
      "<h2>Po Drodze</h2>" +
      s.newsFeed
        .map(
          (x) =>
            "<article><time>" +
            date(x.date) +
            "</time><h3>" +
            esc(x.text) +
            "</h3></article>",
        )
        .join("")
    );
  if (tab === "Mapa") return mapScreen();
}
function mapScreen() {
  const points = map?.places || c.locations;
  const dest = points.find((p) => p.poi_id === placeId) || points[0];
  placeId = dest?.poi_id;
  const svg =
    '<svg viewBox="0 0 760 370"><defs><pattern id="g" width="38" height="37" patternUnits="userSpaceOnUse"><path d="M38 0H0V37" fill="none" stroke="#293b48"/></pattern></defs><rect width="100%" height="100%" fill="url(#g)"/>' +
    points
      .map(
        (p) =>
          '<circle data-do="loc:' +
          p.poi_id +
          '" class="' +
          (p === dest ? "current" : "") +
          '" cx="' +
          (p.coords.lng - 18.2) * 1090 +
          '" cy="' +
          (54.67 - p.coords.lat) * 866 +
          '" r="' +
          (p === dest ? 7 : 4) +
          '"><title>' +
          esc(p.name) +
          "</title></circle>",
      )
      .join("") +
    '<text x="20" y="350">N ↑  WGS 84</text></svg>';
  return (
    '<div class="row">' +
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
    '"></div>' +
    btn("places", "Filtruj miasto") +
    btn("local", "Miejsca sprawy") +
    svg +
    select(
      "dest",
      points
        .map((p) => opt(p.poi_id, p.name + " · " + p.city, dest === p))
        .join(""),
    ) +
    (dest
      ? "<p>" +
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
        btn("field:observe", "Obserwacja") +
        select(
          "hours",
          [1, 4, 8, 12, 16].map((x) => opt(x, x + " h")).join(""),
        ) +
        btn("field:rest", "Odpoczynek") +
        (c.tier === "TUTORIAL" && dest === c.locations[0]
          ? btn("field:owner", "Poproś właściciela o wydanie rzeczy")
          : "")
      : "Brak wyników")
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
  if (id === "case") {
    chosen = v;
    tab = "Dyżurka";
    map = null;
    reply = null;
  } else if (id === "doc") docId = v;
  else if (id === "dest") placeId = v;
  else if (id === "inst") {
    inst = v;
    act = null;
  } else if (id === "act") act = v;
  else return;
  render();
});
async function run(action) {
  const [op, v] = action.split(":"),
    me = s.team.players.find((x) => x.id === s.playerId);
  if (op === "out") {
    localStorage.setItem("m04-previous", JSON.stringify(session));
    session = null;
    localStorage.removeItem("m04");
    ws?.close();
    location.reload();
    return;
  }
  if (op === "page") {
    tab = pages[v];
    map = null;
    reply = null;
    if (tab === "Mapa") map = { ...(await api("places")), places: c.locations };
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
    const warning = s.institutions.find((x) => x.id === inst).warning;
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
    map = { ...(await api("places?" + new URLSearchParams(f))), ...f };
  }
  if (op === "local") map = { ...map, places: c.locations };
  if (op === "field" || op === "micro")
    await post("field", {
      code: v || "micro",
      poiId: v ? placeId : "ANC_GDA_WRZ_HQ",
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
}
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-do]");
  if (!el || submitting) return;
  submitting = true;
  try {
    await run(el.dataset.do);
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

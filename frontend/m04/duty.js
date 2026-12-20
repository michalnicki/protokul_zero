const rooms = {
  DYZURKA: "Dyżurka",
  BIURO: "Biuro",
  SALA: "Pokój przesłuchań",
  GARAZ: "Garaż",
  KANCELARIA: "Kancelaria",
};
const zones = {
  DYZURKA: [
    [16, 29, "page:10", "Zgłoszenia 112"],
    [33, 66, "phone", "Telefon"],
    [56, 56, "city", "Sytuacja w mieście"],
    [83, 28, "team", "Grafik i radiowozy"],
  ],
  SALA: [
    [25, 35, "page:6", "Lustro weneckie"],
    [58, 72, "page:6", "Przesłuchanie • art. 233"],
    [80, 45, "page:1", "Materiały z akt"],
  ],
  GARAZ: [
    [18, 62, "page:3", "Radiowóz"],
    [52, 48, "public", "Komunikacja miejska"],
    [82, 36, "team", "Klucze i grafik"],
  ],
  KANCELARIA: [
    [22, 28, "page:7", "Raport końcowy"],
    [33, 69, "prok", "Wnioski i billingi"],
    [73, 64, "chief", "Naczelnik"],
  ],
};
const names = {
  travel: "Jedź osobiście",
  quiet: "Cicha wizyta",
  sirens: "Patrol na kogutach",
  inspect: "Oględziny",
  observe: "Obserwacja",
  camera: "Sprawdź DVR",
};
const $ = (q) => document.querySelector(q);
const roomId = (s) => s.position?.split(":")[1];

const atBase = (s) => s.position?.startsWith("KOMENDA:");
export function dutyUI({
  esc,
  btn,
  opt,
  select,
  date,
  room,
  api,
  notify,
  placeFigure,
}) {
  let notice,
    guideKey,
    timer,
    serverDiff = 0;
  function profiles(data) {
    $("#cards").innerHTML = data
      .map(
        (p, j) =>
          `<button class="officer" data-profile="${esc(p.id)}" aria-pressed="false"><span class="badge-id"><svg viewBox="0 0 64 72"><circle cx="32" cy="24" r="15"/><path d="M4 70Q6 39 32 41T60 70Z"/><path fill="#183641" d="M21 43L32 62L43 43L32 50Z"/></svg>GD / 0${j + 1}</span><strong>${esc(p.title)}</strong><p>${esc(p.bio)}</p><b>Plusy</b>${esc(p.advantage)}<b>Ograniczenia</b>${esc(p.drawback)}</button>`,
      )
      .join("");
    for (const card of document.querySelectorAll(".officer"))
      card.onclick = () => {
        $("#profile").value = card.dataset.profile;
        for (const item of document.querySelectorAll(".officer"))
          item.setAttribute("aria-pressed", item === card);
        $("#confirm-officer").textContent =
          "Rozpocznij • " + card.querySelector("strong").textContent;
      };
    $(".officer").click();
  }
  function location(p) {
    return rooms[p.position?.split(":")[1]] || p.site || "W terenie";
  }
  function clock(s) {
    const node = $(".clock time");
    if (node) node.textContent = s.clock.isoNow.slice(11, 19);
    if (s.wall) serverDiff = s.wall - Date.now();
  }
  function header(s, c, tab, profile) {
    if (notice && s.bulletin?.id !== notice && s.bulletin)
      notify(s.bulletin.text);
    notice = s.bulletin?.id || "-";
    clock(s);
    const a = s.activity,
      place = atBase(s) ? rooms[roomId(s)] : s.currentLocation?.name;
    $("#floor").innerHTML =
      '<div class="rooms">' +
      (atBase(s)
        ? Object.entries(rooms)
            .map(([id, name]) => {
              const crew = s.team.players.filter(
                (p) => p.position === "KOMENDA:" + id,
              );
              return btn(
                "room:" + id,
                name +
                  (crew.length
                    ? " · " + crew.map((p) => p.name.slice(0, 12)).join(", ")
                    : ""),
                roomId(s) === id ? "here" : "",
              );
            })
            .join("")
        : btn("page:0", "● " + place, "here") +
          btn("return", "Wróć na komendę")) +
      btn("pause", s.clock.pausedBy ? "Wznów" : "Ⅱ Pauza") +
      (s.clock.pausedBy
        ? "<strong>Zegar wstrzymany przez " +
          esc(s.clock.pausedBy) +
          "</strong>"
        : "") +
      "</div>" +
      (a
        ? '<div class="active-task">' +
          esc(a.label + " • " + place) +
          btn("activity", "Wróć do czynności") +
          btn("abort", "Zakończ / Przerwij") +
          "</div>"
        : "");
    const v = s.vote,
      d = $("#vote");
    clearInterval(timer);
    if (!v || !v.members.some((p) => p.id === s.playerId)) d.close();
    else {
      const owner = v.owner === s.playerId,
        me = v.members.find((p) => p.id === s.playerId);
      d.innerHTML =
        "<small>ZEGAR ZESPOŁU • <span id=countdown></span></small><h2>" +
        esc(v.name) +
        " chce przewinąć czas o " +
        v.minutes +
        " min (do " +
        date(v.target) +
        "). " +
        (owner ? "" : "Zgadzasz się?") +
        "</h2><p>Zgody • " +
        v.members.filter((p) => p.yes).length +
        "/" +
        v.members.length +
        "</p><p>" +
        v.members.map((p) => esc(p.name) + (p.yes ? " ✓" : " …")).join(" · ") +
        "</p>" +
        (owner
          ? btn("vote:cancel", "Anuluj")
          : (me.yes ? "" : btn("vote:yes", "Zgadzam się", "primary")) +
            btn("vote:no", "Odrzucam"));
      const count = () =>
        ($("#countdown").textContent =
          Math.max(0, Math.ceil((v.until - Date.now() - serverDiff) / 1000)) +
          " s");
      count();
      timer = setInterval(count, 500);
      d.oncancel = (e) => e.preventDefault();
      if (!d.open) d.showModal();
    }
    const g = $("#guide");
    g.hidden = true;
    if (c.tier !== "TUTORIAL" || c.closed) return;
    guideKey = "brief-" + s.playerId;
    let stage = +(localStorage.getItem(guideKey) || 0);
    if (stage === 0 && roomId(s) === "DYZURKA") stage = 2;
    if (stage === 1 && roomId(s) === "DYZURKA") stage++;
    if (stage === 2 && tab === "Odprawa") stage++;
    if (stage === 3 && s.board.evidenceBlocks.some((b) => b.caseId === c.id))
      stage++;
    if (stage === 4 && (!atBase(s) || s.pendingActions.length)) stage++;
    if (stage === 5 && s.interview) stage++;
    localStorage.setItem(guideKey, stage);
    const steps = [
      profile.title +
        " • " +
        profile.advantage +
        " Ograniczenia • " +
        profile.drawback,
      "Pasek komendy prowadzi do pięciu pomieszczeń. Przejdź do Dyżurki.",
      "Na tablicy zgłoszeń 112 przyjmij teczkę i przeczytaj pierwszy meldunek.",
      "W Biurze otwórz Akta. Zaznacz fragment tekstu, nadaj mu własną etykietę i użyj Zakreślacza.",
      "W Garażu otwórz mapę. Możesz pojechać osobiście lub wysłać wolnego funkcjonariusza z grafiku.",
      "Na miejscu możesz rozpytać obecnych. Do protokołu wezwij osobę telefonicznie w Biurze. Po jej przybyciu przejdź do Pokoju przesłuchań.",
    ];
    if (stage < steps.length) {
      g.hidden = false;
      g.innerHTML =
        "<small>Dyżur 0 · " +
        (stage + 1) +
        "/6</small><p>" +
        esc(steps[stage]) +
        "</p>" +
        btn("guide:next", "Dalej") +
        btn("guide:skip", "Pomiń ×");
    }
  }
  function guide(v) {
    localStorage.setItem(
      guideKey,
      v === "skip" ? 6 : +localStorage.getItem(guideKey) + 1,
    );
  }
  function board(s, c) {
    return (
      '<div class="dispatch-board">' +
      Object.entries({
        MAIN: "Główne",
        SIDE: "Poboczne",
        MICRO: "Mikro",
        TUTORIAL: "Dyżur 0",
      })
        .map(([tier, label]) => {
          const items = s.cases.filter((x) => x.tier === tier),
            live = items.filter((x) => !x.closed),
            waiting = s.pool[tier] - items.length;
          if (!items.length && (!s.sandbox || tier === "TUTORIAL")) return "";
          return (
            "<section><h3>" +
            label +
            "</h3><small>" +
            live.length +
            " w toku • " +
            (items.length - live.length) +
            " zamknięte • " +
            waiting +
            " w puli</small>" +
            live
              .map((x) => {
                const who = s.team.players
                  .filter((p) => p.focus === x.id)
                  .map((p) => p.name)
                  .join(", ");
                return (
                  '<button class="file-tab ' +
                  (x === c ? "current" : "") +
                  '" data-do="case:' +
                  esc(x.id) +
                  '"><small>' +
                  esc(
                    { MAIN: "I", SIDE: "II", MICRO: "III", TUTORIAL: "0" }[
                      tier
                    ] +
                      " / " +
                      x.phase,
                  ) +
                  "</small><b>" +
                  esc(x.title) +
                  "</b>" +
                  esc(who || "Przyjmij teczkę") +
                  (x.next ? "<br>Eskalacja • " + date(x.next) : "") +
                  "</button>"
                );
              })
              .join("") +
            (s.sandbox && waiting > 0
              ? btn("dispatch:" + tier, "+ Nowe zgłoszenie • " + label)
              : "") +
            "</section>"
          );
        })
        .join("") +
      "</div>" +
      (s.cases.some((x) => x.closed)
        ? "<details><summary>Archiwum dyżurki</summary>" +
          s.cases
            .filter((x) => x.closed)
            .map((x) => btn("case:" + x.id, x.title))
            .join("") +
          "</details>"
        : "")
    );
  }
  function contacts(s, c, phone = false) {
    const formal = roomId(s) === "SALA";
    if (c.closed) return "<p>Sprawa zamknięta.</p>";
    const people = c.people.filter(
      (x) => phone || (formal ? x.present : x.local),
    );
    return (
      people
        .map(
          (x) =>
            "<article><b>" +
            esc(x.name) +
            "</b> " +
            (x.closed
              ? "Odmowa składania wyjaśnień"
              : phone
                ? x.present
                  ? "W komendzie"
                  : x.arrival
                    ? "Stawi się • " + date(x.arrival)
                    : btn("summon:" + x.index, "Wezwij na komendę")
                : btn(
                    "talk:" + x.index,
                    x.ongoing
                      ? "Stań za lustrem"
                      : formal
                        ? "Do protokołu"
                        : "Rozpytaj",
                  )) +
            (phone && x.site && !x.present
              ? "<small>" + esc(x.site) + "</small>"
              : "") +
            btn("person:" + x.index, "Przypnij") +
            "</article>",
        )
        .join("") ||
      "<p>" +
        (formal
          ? "Sala wolna. Wezwania przyjmuje dyżurny i sekretariat w biurze."
          : "Brak dostępnych rozmówców.") +
        "</p>"
    );
  }
  function actions(p, local = false) {
    return (
      p.actions
        .filter((x) => !local || !["quiet", "sirens", "travel"].includes(x))
        .map((x) =>
          btn(
            "field:" + x,
            p.official ? "Wizyta służbowa" : names[x],
            x === "travel" ? "primary" : "",
          ),
        )
        .join("") +
      (p.actions.includes("observe")
        ? select(
            "hours",
            [1, 4, 8, 12, 16].map((x) => opt(x, x + " h")).join(""),
          )
        : "") +
      (p.hasCamera ? btn("monitor:archive", "Archiwum DVR") : "")
    );
  }
  function scene(s, c) {
    const key = roomId(s);
    if (!atBase(s)) {
      const p = s.currentLocation;
      return (
        '<section class="field-view"><div id="field-photo"></div><div class="field-body"><small>' +
        esc([p.city, p.district, p.category].filter(Boolean).join(" • ")) +
        "</small><h2>" +
        esc(p.name) +
        "</h2><p>" +
        esc(p.address) +
        " · " +
        esc(s.weather) +
        "</p>" +
        c.institutions
          .filter((i) => i.present)
          .map((i) => btn("site:" + i.id, i.name))
          .join("") +
        actions(p, true) +
        (c.tier === "TUTORIAL" && p.poi_id === c.locations[0]?.poi_id
          ? btn("field:owner", "Poproś właściciela o wydanie rzeczy")
          : "") +
        "<h3>Na miejscu</h3>" +
        contacts(s, c) +
        (c.tier === "TUTORIAL" && c.closed
          ? btn("dispatch:SLICE", "Rozpocznij S-01", "primary")
          : "") +
        btn("page:3", "Jedź dalej") +
        btn("return", "Wróć na komendę") +
        "</div></section>"
      );
    }
    if (key === "BIURO")
      return (
        room()
          .replace(
            'aria-label="Wniosek" data-do="page:7"',
            'aria-label="Telefon" data-do="phone"',
          )
          .replace(">Wniosek<", ">Telefon<") +
        (c.tier === "TUTORIAL" && c.closed
          ? btn("dispatch:SLICE", "Rozpocznij S-01", "brief")
          : "")
      );
    return (
      '<div class="suite ' +
      key +
      '">' +
      zones[key]
        .map(
          ([x, y, op, label]) =>
            `<button style="left:${x}%;top:${y}%" data-do="${op}">◉ ${label}</button>`,
        )
        .join("") +
      "</div>"
    );
  }
  async function photograph(p) {
    const node = $("#field-photo");
    if (!node) return;
    const r = await api(
      "places/" + encodeURIComponent(p.poi_id) + "/photo",
      null,
      "GET",
      true,
    );
    if (r.status === 204) return;
    const blob = await r.blob();
    if (!node.isConnected) return;
    const credit = JSON.parse(
      decodeURIComponent(r.headers.get("X-Photo-Credit") || "{}"),
    );
    if (
      !/^https:\/\/(?:commons\.wikimedia\.org|[a-z]+\.wikipedia\.org|www\.mapillary\.com)\//.test(
        credit.source_url,
      )
    )
      delete credit.source_url;
    const reader = new FileReader();
    reader.onload = () => {
      if (node.isConnected)
        node.innerHTML = placeFigure({ ...credit, url: reader.result }, p.name);
    };
    reader.readAsDataURL(blob);
  }
  return {
    profiles,
    header,
    guide,
    board,
    contacts,
    actions,
    scene,
    photograph,
    clock,
    location,
  };
}

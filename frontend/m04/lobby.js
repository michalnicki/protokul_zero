const $ = (q) => document.querySelector(q);
const key = (id) => "m04-room:" + id;
function saved(k) {
  try {
    const x = JSON.parse(localStorage.getItem(k));
    const sessionId = x?.sessionId || x?.campaignId;
    if (sessionId && x.token) return { ...x, sessionId, campaignId: sessionId };
  } catch {}
}
const query = new URLSearchParams(location.search);
const requested = query.get("session");
const current = saved("m04");
if (current)
  localStorage.setItem(key(current.sessionId), JSON.stringify(current));

export function activeSession() {
  if (query.has("lobby")) return null;
  return (requested ? saved(key(requested)) : current) ?? null;
}
function url(id) {
  const link = new URL("/", window.location.origin);
  link.searchParams.set("session", id);
  return link.href;
}
export function remember(session) {
  const raw = JSON.stringify(session);
  localStorage.setItem(key(session.sessionId), raw);
  localStorage.setItem("m04", raw);
  history.replaceState(null, "", url(session.sessionId));
}
export function switchSession(session) {
  localStorage.setItem("m04-previous", JSON.stringify(session));
  if (saved("m04")?.sessionId === session.sessionId)
    localStorage.removeItem("m04");
  location.replace("/?lobby");
}
export function forget(session) {
  localStorage.removeItem(key(session.sessionId));
  if (saved("m04")?.sessionId === session.sessionId)
    localStorage.removeItem("m04");
}
export async function invite(id, notify) {
  const link = url(id);
  try {
    await navigator.clipboard.writeText(link);
    notify("Skopiowano link do pokoju");
  } catch {
    window.prompt("Skopiuj link do pokoju", link);
  }
}
function element(tag, text, name) {
  const el = document.createElement(tag);
  el.className = name;
  el.textContent = text;
  return el;
}
export function lobby({ api, start, notify, err, esc, opt, select }) {
  let rooms = [],
    busy = false;
  function enter(raw) {
    $("#leave-list").click();
    const code = raw.trim();
    const room = rooms.find(
      (x) => x.sessionId.toLowerCase() === code.toLowerCase(),
    );
    if (!room) return err(Error("Nie znaleziono sesji. Sprawdź kod pokoju."));
    if (saved(key(room.sessionId))) return location.assign(url(room.sessionId));
    if (room.mode === "solo" && !room.hasPin)
      return err(
        Error("Do tej służby wrócisz na urządzeniu, na którym ją utworzono."),
      );
    $("#room").value = room.sessionId;
    $("#new-session").hidden = true;
    $("#incoming").hidden = false;
    $("#room-title").textContent = room.label + " · " + room.sessionId;
    $("#incoming").dataset.id = room.sessionId;
    $("#join-pin").value = "";
    $("#join-lock").hidden = !room.hasPin;
    $("#join").textContent =
      room.mode === "solo" ? "Wznów sesję" : "Dołącz do służby";
    $(room.hasPin ? "#join-pin" : "#join").focus();
  }
  async function refresh() {
    rooms = (await api("sessions")).sessions;
    const list = $("#roster");
    list.replaceChildren();
    if (!rooms.length)
      list.append(
        element(
          "p",
          "Po rozpoczęciu służby znajdziesz tu swoje zapisane sesje.",
          "quiet-shift",
        ),
      );
    for (const r of rooms) {
      const row = element("article", "", "shift-row");
      const resume = element("button", "", "resume");
      const known = saved(key(r.sessionId));
      const label =
        (r.mode === "solo" ? "Solo" : "Kooperacja") +
        (r.hasPin ? " · PIN" : "") +
        (known ? " · Ten gracz" : "");
      const minutes = Math.floor(60 * r.currentHour);
      const time =
        Math.floor(minutes / 60) +
        " h " +
        String(minutes % 60).padStart(2, "0") +
        " min";
      const last = new Date(r.lastActivity).toLocaleString("pl-PL", {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
      resume.append(
        element("small", label, ""),
        element("strong", r.label, ""),
        element("span", r.sessionId + "  ·  " + time, ""),
        element("span", "Ostatnia aktywność " + last, ""),
      );
      resume.onclick = () => enter(r.sessionId);
      row.append(resume);
      if (r.mode === "coop") {
        const copy = element("button", "Kopiuj link do pokoju", "copy");
        copy.onclick = () => invite(r.sessionId, notify);
        row.append(copy);
      }
      list.append(row);
    }
  }
  $("#room-code").onsubmit = (e) => {
    e.preventDefault();
    enter($("#room").value);
  };
  $("#reload-rooms").onclick = () => refresh().catch(err);
  $("#cancel-join").onclick = () => {
    history.replaceState(null, "", "/?lobby");
    $("#incoming").hidden = true;
    $("#new-session").hidden = false;
    $("#join-pin").value = "";
  };
  $("#join-pin").onkeydown = (e) => {
    if (e.key === "Enter") $("#join").click();
  };
  for (const id of ["sandbox", "coop", "tutorial", "road", "join"]) {
    $("#" + id).onclick = () => {
      if (["tutorial", "road"].includes(id)) return launch(id);
      $("#coop-box").hidden = id !== "coop";
      $("#shift-kind").hidden = id === "join";
      $("#lobby").hidden = true;
      $("#officers").hidden = false;
      $("#confirm-officer").onclick = () => {
        const duty = $("[name=duty]:checked").value;
        return launch(
          id === "join" || duty === "campaign" ? id : duty,
          id === "coop",
        );
      };
    };
  }
  $("#leave-list").onclick = () => {
    $("#officers").hidden = true;
    $("#lobby").hidden = false;
  };
  async function launch(id, shared = false) {
    const button = $("#confirm-officer");
    if (busy) return;
    busy = button.disabled = true;
    try {
      const joining = id === "join";
      const mode = shared || id === "coop" ? "coop" : "solo";
      const pin = joining
        ? $("#join-pin").value.trim()
        : mode === "coop"
          ? $("#session-pin").value.trim()
          : "";
      if (pin && !/^\d{4,8}$/.test(pin))
        throw Error("PIN musi mieć od 4 do 8 cyfr.");
      await start(
        id,
        {
          label: mode === "coop" ? $("#session-label").value.trim() : "",
          mode,
          pin,
          playerName:
            $("#name").value.trim() ||
            $(".officer[aria-pressed=true] .badge-id").textContent,
        },
        $("#incoming").dataset.id,
      );
      $("#session-pin").value = $("#join-pin").value = "";
      if (!joining && mode === "coop")
        notify("W panelu Zespół możesz skopiować link do pokoju.");
    } catch (e) {
      err(e);
    } finally {
      busy = button.disabled = false;
    }
  }
  refresh()
    .then(() => {
      if (requested && !query.has("lobby")) enter(requested);
    })
    .catch(err);
  const old = saved("m04-previous");
  if (!old || requested) return;
  fetch("/api/sessions/state", {
    headers: {
      "X-Session-Id": old.sessionId,
      Authorization: "Bearer " + old.token,
    },
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const completed = data?.cases?.filter((x) => x.closed) || [];
      if (completed.length) $("#exclude").closest("details").hidden = false;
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

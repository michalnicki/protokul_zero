const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const stamp = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  dateStyle: "medium",
  timeStyle: "short",
});
function ago(at, now) {
  const mins = Math.max(
    0,
    Math.floor((Date.parse(now) - Date.parse(at)) / 60000),
  );
  if (!mins) return "teraz";
  if (mins < 60) return mins + " min temu";
  if (mins < 1440) return Math.floor(mins / 60) + " godz. temu";
  return mins < 2880 ? "wczoraj" : Math.floor(mins / 1440) + " dni temu";
}
function time(at, now) {
  return `<time datetime="${esc(at)}" title="${stamp.format(new Date(at))}">${ago(at, now)}</time>`;
}
export function placeFigure(photo, label) {
  if (!photo?.url) return "";
  const caption = [photo.area ? "Okolica" : "", photo.author, photo.license]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
  const by = photo.source_url
    ? `<a href="${esc(photo.source_url)}" target="_blank" rel="noopener noreferrer">${caption}</a>`
    : caption;
  return `<figure class="local-photo"><button type="button" aria-label="Powiększ zdjęcie"><img loading="lazy" src="${esc(photo.url)}" alt="${esc(label)}"></button>${by ? "<figcaption>" + by + "</figcaption>" : ""}</figure>`;
}
document.addEventListener(
  "error",
  (event) => {
    if (event.target.matches?.(".local-photo img"))
      event.target.closest("figure").remove();
    if (event.target.matches?.("#social .portrait img")) event.target.remove();
  },
  true,
);
document.addEventListener("click", (event) => {
  const button = event.target.closest(".local-photo button");
  if (!button) return;
  const dialog = document.createElement("dialog");
  dialog.className = "photo-view";
  dialog.setAttribute("aria-label", "Powiększenie zdjęcia");
  dialog.innerHTML = "<button autofocus>Zamknij ×</button>";
  const full = button.querySelector("img").cloneNode();
  full.loading = "eager";
  dialog.append(full);
  const caption = button.parentElement.querySelector("figcaption");
  if (caption) dialog.append(caption.cloneNode(true));
  document.body.append(dialog);
  dialog.onclick = (e) => {
    if (e.target === dialog || e.target.matches("button")) dialog.close();
  };
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
});
function author(a) {
  return `<button class="byline" type="button" data-author="${esc(a.id)}">
    <span class="portrait" style="background:${esc(a.color)}">${esc(a.initials)}${a.avatar_url ? `<img alt="" src="${esc(a.avatar_url)}" loading="lazy">` : ""}</span>
    <span><b>${esc(a.name)}${a.verified ? ' <i title="Zweryfikowany profil">✓</i>' : ""}</b><span>${esc(a.handle)}</span></span></button>`;
}
const tags = (items) =>
  items
    .map(
      (t) => `<button type="button" data-tag="${esc(t)}">#${esc(t)}</button>`,
    )
    .join(" ");
function card(p, now) {
  return `<article data-entry="${esc(p.id)}">
    ${author(p.author)}
    <div class="meta">${esc(p.district || p.city)} · ${time(p.at, now)}</div>
    <button class="group-link" type="button" data-group="${esc(p.group.id)}">${esc(p.group.name)}</button>
    <p>${esc(p.content)}</p>
    ${placeFigure(p.credit || { url: p.photo_url }, "Zdjęcie użytkownika " + p.author.name)}
    ${tags(p.tags)}
    <div class="counts"><span>♥ ${p.likes}</span> <span>↗ ${p.shares} udost.</span></div>
    ${p.comments.length ? `<details class="responses"><summary>Komentarze (${p.comments.length})</summary>${p.comments.map((x) => `<div>${author(x.author)} ${time(x.at, now)}<p>${esc(x.text)}</p></div>`).join("")}</details>` : ""}
    <button class="capture" data-save="${esc(p.id)}" type="button">Zachowaj do Akt</button></article>`;
}
function filters(data, query) {
  const select = (key, label, values) =>
    `<label>${label}<select name="${key}"><option value="">Wszystkie</option>${values.map((x) => `<option value="${esc(x.id ?? x)}" ${query[key] === (x.id ?? x) ? "selected" : ""}>${esc(x.name ?? x)}</option>`).join("")}</select></label>`;
  return (
    select("city", "Miasto", data.cities) +
    select("district", "Dzielnica", data.districts) +
    select("group", "Grupa", data.groups) +
    select("tag", "Tag", data.tags)
  );
}
export function socialBadge(count) {
  if (!count) return;
  const badge = document.createElement("span");
  badge.className = "social-unread";
  badge.textContent = count > 99 ? "99+" : String(count);
  badge.setAttribute("aria-label", "Nieprzeczytane wpisy: " + count);
  document.querySelector('nav [data-do="page:8"]')?.append(badge);
}
export function createPortal({ api, save, open, err, notify, markRead }) {
  let root,
    current,
    seq = 0,
    query = {},
    feed,
    active,
    news,
    revision;
  const find = (q) => root.querySelector(q);
  const scroll = () => root.closest(".surface");
  function sync() {
    const saved = new Set(current.documents.map((x) => x.id));
    for (const button of root.querySelectorAll("[data-save]")) {
      const exists = saved.has("PORTAL_" + button.dataset.save);
      button.textContent = exists
        ? "Otwórz w Aktach"
        : current.closed
          ? "Sprawa zamknięta"
          : "Zachowaj do Akt";
      button.disabled = !exists && current.closed;
      button.classList.toggle("saved", exists);
    }
  }
  function update(s, c) {
    current = c;
    const refresh = find("[data-refresh]");
    if (revision !== s.portalRevision) refresh.hidden = false;
    refresh.textContent = s.unread_social_count
      ? "Odśwież · Nowe wpisy (" + s.unread_social_count + ")"
      : "Odśwież";
    revision = s.portalRevision;
    sync();
    find(".local-news").innerHTML =
      s.newsFeed
        .map(
          (x) =>
            `<article>${stamp.format(new Date(x.date))}<p>${esc(x.text)}</p></article>`,
        )
        .join("") || "<p>Brak nowych wiadomości lokalnych.</p>";
    if (news !== s.clock.isoNow) {
      for (const node of root.querySelectorAll("time"))
        node.textContent = ago(node.dateTime, s.clock.isoNow);
      news = s.clock.isoNow;
    }
  }
  function show(view) {
    for (const node of [feed, find(".profile-view"), find(".local-news")])
      node.hidden = node !== view;
    find("[data-home]").setAttribute("aria-pressed", view === feed);
    find("[data-news]").setAttribute(
      "aria-pressed",
      view === find(".local-news"),
    );
    find("[data-home]").textContent = view === feed ? "Wpisy" : "← Wpisy";
    scroll().scrollTop = view === feed ? Number(feed.dataset.scroll) || 0 : 0;
  }
  async function load(id = "", page = 1) {
    const token = ++seq,
      view = id ? find(".profile-view") : feed;
    const search = new URLSearchParams({
      ...(id ? { scope: query.scope || "all" } : query),
      page,
    });
    if (page > 1 && view.dataset.cursor)
      search.set("cursor", view.dataset.cursor);
    const status = find(".social-status");
    status.textContent = "Wczytywanie…";
    const more = view.querySelector("[data-more]");
    if (more) more.disabled = true;
    try {
      const requestedRevision = revision;
      const data = await api(
        "social/" +
          (id ? "profile/" + encodeURIComponent(id) : "feed") +
          "?" +
          search,
      );
      if (token !== seq || !root.isConnected) return;
      if (page === 1) {
        if (!feed.hidden) feed.dataset.scroll = id ? scroll().scrollTop : 0;
        if (!id) {
          if (requestedRevision === revision)
            find("[data-refresh]").hidden = true;
          find(".facet-grid").innerHTML = filters(data.filters, query);
          find("[name=q]").value = query.q || "";
          find("[name=scope]").value = query.scope || "all";
          const count = Object.keys(query).filter(
            (k) => !["q", "scope"].includes(k) && query[k],
          ).length;
          find("form summary").textContent =
            "Filtry" + (count ? " · " + count : "");
          find(".people").innerHTML = data.people?.map(author).join("") || "";
        } else {
          const a = data.profile;
          view.querySelector(".bio").innerHTML =
            `${author(a)}<div class="meta">${[a.city, a.district].filter(Boolean).map(esc).join(" · ")}</div><p>${esc(a.bio)}</p>${tags(a.tags)}`;
        }
        active = id;
        view.querySelector(".post-list").replaceChildren();
        view.querySelector(".result-total").textContent = data.total
          ? "Wpisy · " + data.total
          : "Brak wpisów";
        show(view);
      }
      const list = view.querySelector(".post-list");
      const seen = new Set(
        [...list.children].map((node) => node.dataset.entry),
      );
      list.insertAdjacentHTML(
        "beforeend",
        data.posts
          .filter((p) => !seen.has(p.id))
          .map((p) => card(p, data.now))
          .join(""),
      );
      more.hidden = !data.hasMore;
      view.dataset.cursor = data.nextCursor || "";
      more.dataset.more = page + 1;
      sync();
      if (
        !id &&
        page === 1 &&
        data.unread_social_count > 0 &&
        data.portalRevision === revision
      )
        await markRead(data.portalRevision);
    } catch (error) {
      if (token === seq) err(error);
    } finally {
      if (token === seq) status.textContent = "";
      more.disabled = false;
    }
  }
  function search() {
    query = Object.fromEntries(new FormData(find("form")));
    return load();
  }
  async function click(e) {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.author) return load(d.author);
    if (d.more) return load(active, Number(d.more));
    if ("refresh" in d) return load();
    if ("home" in d || "news" in d) {
      ++seq;
      find(".social-status").textContent = "";
      if (!feed.hidden) feed.dataset.scroll = scroll().scrollTop;
      if ("news" in d) return show(find(".local-news"));
      active = "";
      show(feed);
      if (!feed.querySelector("article")) return load();
      return;
    }
    if ("clear" in d || d.tag || d.group) {
      query = d.tag
        ? { tag: d.tag, scope: query.scope || "all" }
        : d.group
          ? { group: d.group, scope: query.scope || "all" }
          : {};
      feed.dataset.scroll = 0;
      find("form details").open = !!(d.tag || d.group);
      return load();
    }
    if (d.save) {
      const id = "PORTAL_" + d.save;
      if (current.documents.some((x) => x.id === id)) return open(id);
      b.disabled = true;
      try {
        const result = await save(d.save, current.id);
        if (b.isConnected)
          notify(
            result.created
              ? "Wpis zachowany w Aktach"
              : "Wpis już jest w Aktach",
          );
      } finally {
        if (b.isConnected) sync();
      }
    }
  }
  function mount(el, s, c) {
    root = el;
    revision = s.portalRevision;
    const stream =
      '<div class="result-total"></div><div class="post-list"></div><button hidden data-more="2">Załaduj więcej</button>';
    root.innerHTML = `<div class="channels"><button data-home aria-pressed="true">Wpisy</button><button data-news>Wiadomości</button></div>
      <button data-refresh hidden>Odśwież</button>
      <div class="social-status" aria-live="polite"></div>
      <div class="feed"><form><div class="lookup"><input name="q" type="search" maxlength="160" placeholder="Osoby, firmy, wpisy" aria-label="Szukaj w portalu"><button type="submit">Szukaj</button></div>
      <select name="scope" aria-label="Zakres czasu">
        <option value="all">Wszystkie</option>
        <option value="shift">Nowe z tego dyżuru (od startu)</option>
        <option value="archive">Archiwum sprzed dyżuru</option>
      </select>
      <div class="facets"><details><summary>Filtry</summary><div class="facet-grid"></div></details><button type="button" data-clear>Wyczyść</button></div></form>
      <div class="people"></div>${stream}</div>
      <div class="profile-view" hidden><div class="bio"></div>${stream}</div><div class="local-news" hidden></div>`;
    feed = find(".feed");
    root.onclick = (e) => click(e).catch(err);
    find("form").onsubmit = (e) => {
      e.preventDefault();
      search();
    };
    find("form").onchange = (e) => {
      if (!e.target.matches("select")) return;
      if (e.target.name === "city") find("[name=district]").value = "";
      search();
    };
    update(s, c);
    load();
  }
  return { mount, update };
}

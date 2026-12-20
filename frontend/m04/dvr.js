const encode = encodeURIComponent;
const format = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const timestamp = (ms) => format.format(new Date(ms));
const key = (c) => c.source + "-" + c.id;
function infrared(canvas, x) {
  const ctx = canvas.getContext("2d");
  canvas.width = 840;
  canvas.height = 380;
  const grad = ctx.createRadialGradient(420, 215, 34, 420, 210, 465);
  grad.addColorStop(0, "#727272");
  grad.addColorStop(1, "#070707");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 840, 380);
  ctx.save();
  ctx.translate(423, 190);
  ctx.rotate(-0.048);
  ctx.fillStyle = "#101010";
  ctx.beginPath();
  ctx.roundRect(-316, -155, 632, 267, 95);
  ctx.fill();
  ctx.fillStyle = grad;
  ctx.fillRect(-288, -127, 576, 54);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = "#555";
    ctx.fillRect(-187, -99 + i * 7, 374, 2);
  }
  for (const side of [-1, 1]) {
    const halo = ctx.createRadialGradient(
      side * 260,
      -64,
      10,
      side * 260,
      -64,
      100,
    );
    halo.addColorStop(0, "#fff");
    halo.addColorStop(0.38, "#bdbdbd88");
    halo.addColorStop(1, "#fff0");
    ctx.fillStyle = halo;
    ctx.fillRect(side * 260 - 100, -164, 200, 200);
  }
  ctx.fillStyle = "#e9e9e9";
  ctx.beginPath();
  ctx.roundRect(-222, -35, 444, 94, 8);
  ctx.fill();
  ctx.strokeStyle = "#141414";
  ctx.lineWidth = 3;
  ctx.strokeRect(-216, -30, 432, 84);
  ctx.fillStyle = "#191919";
  ctx.fillRect(-214, -29, 36, 82);
  ctx.textAlign = "center";
  ctx.font = "bold 19px monospace";
  ctx.fillStyle = "#eee";
  ctx.fillText("PL", -196, 43);
  ctx.font = "bold 70px monospace";
  ctx.fillStyle = "#191919";
  ctx.fillText(x.plate, 19, 37, 375);
  ctx.restore();
  let seed = [...x.id].reduce((n, c) => n + c.charCodeAt(0), 11);
  const pixels = ctx.getImageData(0, 0, 840, 380);
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const val = pixels.data[i] + (seed >>> 26) - 32;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = val;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.fillStyle = "#0004";
  for (let i = 0; i < 380; i += 3) ctx.fillRect(0, i, 840, 1);
  ctx.fillStyle = "#000b";
  ctx.fillRect(0, 0, 840, 43);
  ctx.fillRect(0, 335, 840, 45);
  ctx.textAlign = "left";
  ctx.font = "20px monospace";
  ctx.fillStyle = "#eee";
  ctx.fillText(timestamp(x.at) + "    IR 850 nm    1/1000 s    35 mm", 18, 29);
  ctx.fillText(x.camera + "   /   " + x.direction, 18, 364, 795);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#fff";
  ctx.strokeRect(181, 131, 482, 139);
}
export function createMonitoring({
  api,
  esc,
  placeFigure,
  write,
  notify,
  err,
  openDoc,
  openLive,
}) {
  let root,
    current,
    mode = "live",
    selected,
    selectedPoi,
    layer = false,
    cleanup = [],
    epoch = 0;
  const find = (q) => root.querySelector(q);
  const later = (fn) => cleanup.push(fn);
  function dispose() {
    epoch++;
    for (const fn of cleanup.splice(0)) fn();
  }
  async function picture(path) {
    const response = await api(path, null, "GET", true);
    if (response.status === 204) return;
    const credit = JSON.parse(
      decodeURIComponent(response.headers.get("X-Photo-Credit") || "{}"),
    );
    if (
      !/^https:\/\/(?:commons\.wikimedia\.org|[a-z]+\.wikipedia\.org|www\.mapillary\.com)\//.test(
        credit.source_url,
      )
    )
      delete credit.source_url;
    const blob = await response.blob();
    const url = await new Promise((ok, no) => {
      const reader = new FileReader();
      reader.onload = () => ok(reader.result);
      reader.onerror = no;
      reader.readAsDataURL(blob);
    });
    return { ...credit, url };
  }
  const photo = (id) => picture("places/" + encode(id) + "/photo");
  async function preview(container, c, d) {
    const x = d.capture;
    let pic;
    if (x.kind === "gate") {
      if (x.hasImage)
        pic = await picture("cameras/anpr/" + x.id + "/image").catch(
          () => null,
        );
      if (!pic) {
        const canvas = document.createElement("canvas");
        infrared(canvas, x);
        pic = { url: canvas.toDataURL("image/jpeg", 0.92) };
      }
    } else if (x.kind === "photo") {
      pic = await photo(x.poiId).catch(() => null);
    } else if (!c.closed) {
      const info = await api(
        "dvr/recording?" +
          new URLSearchParams({ caseId: c.id, poiId: x.poiId }),
      ).catch(() => null);
      if (!info || info.kind !== x.kind || !container.isConnected) return;
      if (info.kind === "frames")
        pic = { url: info.mediaUrl + "?frame=" + x.second };
      else {
        const video = document.createElement("video");
        video.muted = true;
        video.onloadedmetadata = () => {
          video.currentTime = x.second;
        };
        video.onseeked = () => {
          if (!container.isConnected || !video.videoWidth) return;
          const canvas = document.createElement("canvas");
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          canvas.getContext("2d").drawImage(video, 0, 0);
          container.innerHTML = placeFigure(
            { url: canvas.toDataURL("image/jpeg", 0.92) },
            d.title,
          );
          video.removeAttribute("src");
        };
        video.src = info.mediaUrl;
        return;
      }
    }
    if (container.isConnected && pic)
      container.innerHTML = placeFigure(pic, d.title);
  }
  function map(points, id, mount, unmount, select) {
    const thumb = document.querySelector("#placePhoto"),
      point = points.find((p) => p.poi_id === id);
    if (thumb && point)
      photo(id)
        .then((pic) => {
          if (thumb.isConnected && pic)
            thumb.innerHTML = placeFigure(pic, point.name);
        })
        .catch(() => {});
    const toggle = document.querySelector("#liveLayer");
    toggle.checked = layer;
    const draw = (rows = []) => {
      const cams = rows
        .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng))
        .map((c) => ({
          ...c,
          poi_id: "live-" + key(c),
          coords: { lat: c.lat, lng: c.lng },
          name: "LIVE · " + c.name,
        }));
      mount([...points, ...cams], id, (k) => {
        const cam = cams.find((c) => c.poi_id === k);
        if (!cam) return select(k);
        selected = key(cam);
        mode = "live";
        openLive().catch(err);
      });
      for (const pin of document.querySelectorAll(
        '#atlas .pin[title^="LIVE · "]',
      ))
        pin.classList.add("city-camera");
    };
    draw();
    let request = 0;
    async function load() {
      const attempt = ++request;
      layer = toggle.checked;
      const rows = layer ? (await api("cameras/public")).cameras : [];
      if (!toggle.isConnected || request !== attempt) return;
      unmount(false);
      draw(rows);
      if (layer && rows.length) document.querySelector("#fit").click();
    }
    toggle.onchange = () => load().catch(err);
    if (layer) load().catch(err);
  }
  function mount(el, c) {
    root = el;
    current = c;
    root.innerHTML = `<div class="monitor-tabs"><button data-mode="live">Kamery miejskie LIVE + ANPR</button><button data-mode="archive">Archiwum DVR (Sprawy)</button></div><div class="console-body"></div>`;
    root.querySelectorAll("[data-mode]").forEach(
      (b) =>
        (b.onclick = () => {
          mode = b.dataset.mode;
          show();
        }),
    );
    show();
  }
  function update(c) {
    if (
      !root?.isConnected ||
      current.id !== c.id ||
      current.closed !== c.closed
    )
      return false;
    current = c;
    if (mode === "live") refreshHits().catch(err);
    else if (!find(".playback")) listRecordings().catch(err);
    return true;
  }
  function show() {
    dispose();
    root
      .querySelectorAll("[data-mode]")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode));
    const body = find(".console-body");
    if (mode === "archive") {
      body.innerHTML = `<div class="archive-list"></div><div class="player"></div>`;
      listRecordings().catch(err);
    } else {
      body.innerHTML = `<div class="live-grid"><section><div class="tuner"><select id="cityCam" aria-label="Miasto"><option value="">Trójmiasto</option></select><select id="sourceCam" aria-label="Źródło"><option value="">Źródła</option></select></div>
     <select id="feedCam" aria-label="Kamera"><option>Łączenie…</option></select>
     <div class="signal" aria-live="polite"></div><div class="station-info"></div></section>
     <section class="gates"><small>ANPR / LPR · REJESTR SPRAWY</small>
     <form><input aria-label="Tablica" maxlength="24" placeholder="Numer lub prefiks*" required autocomplete="off"><button>Obserwuj</button></form>
     <div class="watch"></div><div class="readings"></div></section></div>`;
      find(".gates form").onsubmit = (e) => {
        e.preventDefault();
        const input = e.target.querySelector("input");
        write("cameras/anpr/watch", { plate: input.value })
          .then(() => {
            input.value = "";
          })
          .catch(err);
      };
      live().catch(err);
      refreshHits().catch(err);
    }
  }
  async function live() {
    const list = find("#feedCam"),
      city = find("#cityCam"),
      source = find("#sourceCam"),
      box = find(".signal"),
      info = find(".station-info");
    const { cameras, offline } = await api("cameras/public");
    if (!list.isConnected) return;
    for (const name of new Set(cameras.map((x) => x.city)))
      city.add(new Option(name, name));
    for (const name of new Set(cameras.map((x) => x.source)))
      source.add(
        new Option(
          { tristar: "TRISTAR", gdansk: "Gdańsk TV", windy: "Windy" }[name],
          name,
        ),
      );
    let cancel = () => {};
    later(() => cancel());
    function tune() {
      cancel();
      box.replaceChildren();
      info.replaceChildren();
      const c = cameras.find((x) => key(x) === list.value);
      if (!c) {
        box.textContent = "BRAK SYGNAŁU / OFFLINE";
        return;
      }
      selected = key(c);
      const label = document.createElement("span");
      info.append(label);
      if (c.type === "video_embed") {
        const player = document.createElement("iframe");
        player.title = c.name;
        player.allowFullscreen = true;
        player.referrerPolicy = "no-referrer";
        player.src = c.embedUrl;
        box.append(player);
        label.textContent = c.fallback
          ? "Katalog rezerwowy · dostępność niepotwierdzona"
          : c.timelapse
            ? "Windy · zapis poklatkowy"
            : c.city + " · " + c.name;
        const link = document.createElement("a");
        link.href = c.embedUrl;
        link.rel = "noopener noreferrer";
        link.target = "_blank";
        link.textContent = "Otwórz odtwarzacz ↗";
        info.append(link);
        return;
      }
      let stopped = false;
      async function fetchFrame() {
        let pic;
        try {
          pic = await picture(c.frameUrl.slice(5));
        } catch {}
        if (stopped) return;
        box.textContent = pic ? "" : "BRAK SYGNAŁU / OFFLINE";
        if (pic) {
          const img = new Image();
          img.src = pic.url;
          img.alt = c.name;
          box.append(img);
          label.textContent =
            pic.author + " · " + (pic.capturedAt || "czas nieznany");
        } else label.textContent = "TRISTAR · brak aktualnej klatki";
      }
      const refresh = document.createElement("button");
      refresh.textContent = "Odśwież";
      refresh.onclick = fetchFrame;
      info.append(refresh);
      box.textContent = "Pobieranie klatki…";
      fetchFrame();
      const timer = setInterval(fetchFrame, 61000);
      cancel = () => {
        stopped = true;
        clearInterval(timer);
      };
    }
    function filter() {
      list.replaceChildren();
      for (const x of cameras)
        if (
          (!city.value || city.value === x.city) &&
          (!source.value || source.value === x.source)
        )
          list.add(
            new Option(
              x.city + " · " + x.name,
              key(x),
              false,
              selected === key(x),
            ),
          );
      tune();
    }
    if (!selected)
      selected = key(
        cameras.find((c) => c.source === "gdansk") || cameras[0] || {},
      );
    if (offline.length) {
      const msg = document.createElement("p");
      msg.textContent = "Offline · " + offline.join(", ");
      info.after(msg);
    }
    source.onchange = city.onchange = filter;
    list.onchange = tune;
    filter();
  }
  let version = 0;
  async function refreshHits() {
    const target = find(".readings"),
      token = ++version;
    if (!target) return;
    const { watchlist, hits } = await api(
      "cameras/anpr/hits?caseId=" + encode(current.id),
    );
    if (!target.isConnected || token !== version) return;
    const watch = find(".watch");
    watch.replaceChildren();
    for (const plate of watchlist) {
      const del = document.createElement("button");
      del.textContent = plate + " ×";
      del.title = "Usuń z obserwacji";
      del.onclick = () =>
        write("cameras/anpr/watch/" + encode(plate), {}, "DELETE").catch(err);
      watch.append(del);
    }
    const previous = target.querySelector("select")?.value;
    if (!hits.length) {
      target.textContent = watchlist.length
        ? "Brak trafień w tej sprawie."
        : "Obserwacja dotyczy pojazdów w symulacji. Obraz publiczny nie jest analizowany.";
      return;
    }
    target.innerHTML = `<select aria-label="Przejazdy"></select><div class="gate"></div>`;
    const select = target.querySelector("select"),
      panel = target.querySelector(".gate");
    for (const x of hits)
      select.add(
        new Option(
          timestamp(x.at) + " · " + x.plate,
          x.id,
          false,
          x.id === previous,
        ),
      );
    select.onchange = async () => {
      const x = hits.find((x) => x.id === select.value);
      panel.innerHTML = `<canvas aria-label="Zbliżenie IR"></canvas><b>${esc(x.camera)}</b><p>${esc(x.direction)} · ${esc(x.detail)}</p><button class="primary" data-save-hit>Zapisz trafienie ANPR do Akt</button>`;
      const canvas = panel.querySelector("canvas");
      infrared(canvas, x);
      const button = panel.querySelector("button");
      const id = "ANPR_" + x.caseId + "_" + x.id;
      if (current.documents.some((d) => d.id === id)) {
        button.textContent = "Otwórz w Aktach";
        button.onclick = () => openDoc(id);
      } else
        button.onclick = () =>
          write("cameras/anpr/save-hit", { caseId: x.caseId, hitId: x.id })
            .then(() => notify("Trafienie ANPR w Aktach"))
            .catch(err);
      if (x.hasImage) {
        const pic = await picture("cameras/anpr/" + x.id + "/image").catch(
          () => null,
        );
        if (pic && canvas.isConnected) {
          const img = new Image();
          img.alt = "Zbliżenie IR";
          img.onload = () => canvas.replaceWith(img);
          img.src = pic.url;
        }
      }
    };
    select.onchange();
  }
  async function listRecordings() {
    const list = find(".archive-list"),
      caseId = current.id;
    if (current.closed) {
      list.textContent =
        "Sprawa zamknięta. Zabezpieczone materiały pozostają w Aktach.";
      return;
    }
    const { cameras } = await api("dvr/archive?caseId=" + encode(caseId));
    if (!list.isConnected) return;
    list.replaceChildren();
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Rejestratory");
    const msg = document.createElement("p");
    list.append(select, msg);
    if (!cameras.length) {
      select.remove();
      msg.textContent = "W znanych lokalizacjach sprawy nie ma rejestratorów.";
      return;
    }
    for (const c of cameras)
      select.add(
        new Option(
          c.name +
            " · " +
            { locked: "brak dostępu", ready: "zapis", expired: "nadpisany" }[
              c.state
            ],
          c.poiId,
        ),
      );
    select.value =
      cameras.find((x) => x.poiId === selectedPoi)?.poiId ||
      cameras.find((x) => x.state === "ready")?.poiId ||
      cameras[0].poiId;
    select.onchange = () => {
      dispose();
      const player = find(".player");
      player.replaceChildren();
      selectedPoi = select.value;
      const c = cameras.find((x) => x.poiId === select.value);
      msg.textContent =
        c.state === "locked"
          ? "Oczekuje na wydanie nagrania lub zgodę prokuratora."
          : c.state === "expired"
            ? "Upłynął okres retencji."
            : "";
      if (c.state === "ready") play(player, caseId, c.poiId).catch(err);
    };
    select.onchange();
  }
  async function play(panel, caseId, poiId) {
    const token = epoch;
    const info = await api(
      "dvr/recording?" + new URLSearchParams({ caseId, poiId }),
    );
    if (token !== epoch || !panel.isConnected) return;
    const { camera, kind, markers, stamp, mediaUrl } = info;
    panel.innerHTML = `<div class="playback">
     <div class="raster"><div class="capture-media"></div><div class="hud"><b>● REC　${esc(camera)}</b><time></time></div><div class="motion"></div></div>
     <div class="track"><div class="marks"></div><input type="range" min="0" step="1" value="0" aria-label="Oś nagrania"></div>
     <div class="transport"><button data-step="-1" aria-label="Cofnij sekundę">−1 s</button><button data-play>▶ Start</button><button data-step="1" aria-label="Dalej o sekundę">+1 s</button><select aria-label="Prędkość"><option value="1">1×</option><option value="4">4×</option><option value="16">16×</option></select><button data-frame class="primary">Zapisz klatkę do Akt</button></div>
     <div class="source-note"></div></div>`;
    const get = (q) => panel.querySelector(q);
    const screen = get(".raster"),
      media = get(".capture-media"),
      range = get("input"),
      speed = get("select"),
      button = get("[data-play]"),
      save = get("[data-frame]"),
      note = get(".source-note");
    let duration = info.duration,
      running = false,
      second = 0,
      cursor = 0,
      last = 0,
      raf,
      video,
      rendered = -1,
      hasImage = false;
    const base = Date.parse(stamp);
    const stop = () => {
      running = false;
      button.textContent = "▶ Start";
      cancelAnimationFrame(raf);
      video?.pause();
    };
    later(() => {
      stop();
      if (video) {
        video.removeAttribute("src");
        video.load();
      }
    });
    function paint(position) {
      second = Math.min(duration - 1, Math.max(0, Math.floor(position)));
      if (rendered === second) return;
      rendered = second;
      range.value = second;
      const display = timestamp(base + second * 1000),
        hour = Number(display.slice(11, 13));
      get("time").textContent = display;
      screen.classList.toggle("night", hour >= 21 || hour < 5);
      const event = markers.find(
        (m) => second >= m.second && second < m.second + 60,
      );
      get(".motion").textContent = event ? "MOTION  ▸  " + event.detail : "";
      if (kind === "frames") {
        hasImage = false;
        const img = new Image(),
          frame = second;
        img.onload = () => {
          if (token === epoch && frame === second) {
            media.replaceChildren(img);
            hasImage = true;
          }
        };
        img.onerror = () => {
          if (token === epoch && frame === second) {
            media.textContent = "BŁĄD ODCZYTU";
            stop();
          }
        };
        img.src = mediaUrl + "?frame=" + second;
      }
    }
    function seek(n) {
      cursor = Math.max(0, Math.min(duration - 1, n));
      if (video) video.currentTime = cursor;
      paint(cursor);
    }
    function layout() {
      range.max = duration - 1;
      const marks = get(".marks");
      marks.replaceChildren();
      for (const m of markers.filter((m) => m.second < duration)) {
        const jump = document.createElement("button");
        jump.title = timestamp(base + m.second * 1000) + " · ruch";
        jump.style.left = (100 * m.second) / Math.max(1, duration - 1) + "%";
        jump.onclick = () => {
          stop();
          seek(m.second);
        };
        marks.append(jump);
      }
      seek(0);
    }
    function step(at) {
      if (!running) return;
      cursor = video
        ? video.currentTime
        : cursor + ((at - last) / 1000) * Number(speed.value);
      last = at;
      paint(cursor);
      if (cursor >= duration || video?.ended) stop();
      else raf = requestAnimationFrame(step);
    }
    button.onclick = async () => {
      if (running) return stop();
      if (second >= duration - 1) seek(0);
      if (video) {
        video.playbackRate = Number(speed.value);
        try {
          await video.play();
        } catch {
          return stop();
        }
      }
      if (epoch !== token) return;
      running = true;
      button.textContent = "Ⅱ Pauza";
      last = performance.now();
      raf = requestAnimationFrame(step);
    };
    speed.onchange = () => {
      if (video) video.playbackRate = Number(speed.value);
    };
    range.oninput = () => {
      stop();
      seek(Number(range.value));
    };
    for (const el of panel.querySelectorAll("[data-step]"))
      el.onclick = () => {
        stop();
        seek(second + Number(el.dataset.step));
      };
    save.onclick = async () => {
      stop();
      if (!hasImage && kind !== "photo") {
        notify("Klatka niedostępna");
        return;
      }
      if (video) paint(video.currentTime);
      save.disabled = true;
      try {
        const result = await write("dvr/save-frame", { caseId, poiId, second });
        notify(
          result.created
            ? "Klatka w Aktach"
            : "W Aktach jest już zapis z tej minuty",
        );
        if (token !== epoch) return;
        const link = get(".saved-frame") || document.createElement("button");
        link.className = "saved-frame";
        link.textContent = "Otwórz zapis w Aktach";
        link.onclick = () => openDoc(result.docId);
        get(".transport").append(link);
      } catch (e) {
        err(e);
      } finally {
        save.disabled = false;
      }
    };
    if (kind === "video") {
      video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      media.append(video);
      for (const el of panel.querySelectorAll("button,input,select"))
        el.disabled = true;
      video.onloadedmetadata = () => {
        if (token !== epoch) return;
        duration = Math.min(duration, Math.ceil(video.duration));
        layout();
        for (const el of panel.querySelectorAll("button,input,select"))
          el.disabled = false;
      };
      video.onloadeddata = () => {
        hasImage = true;
      };
      video.onerror = () => {
        if (token === epoch) {
          stop();
          hasImage = false;
          note.textContent = "Nie udało się odczytać pliku wideo.";
        }
      };
      video.src = mediaUrl;
      return;
    }
    layout();
    if (kind === "frames") return;
    screen.classList.add("reconstruction");
    const grain = document.createElement("canvas");
    grain.width = 320;
    grain.height = 180;
    const ctx = grain.getContext("2d");
    const noise = ctx.createImageData(320, 180);
    function texture() {
      for (let i = 0; i < noise.data.length; i += 4) {
        const v = Math.floor(Math.random() * 256);
        noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = v;
        noise.data[i + 3] = 255;
      }
      ctx.putImageData(noise, 0, 0);
    }
    texture();
    screen.prepend(grain);
    const timer = setInterval(() => {
      if (running) texture();
    }, 140);
    later(() => clearInterval(timer));
    media.textContent = "Łączenie…";
    const pic = await photo(poiId).catch(() => null);
    if (epoch !== token) return;
    if (!pic) {
      media.textContent = "BRAK OBRAZU";
      note.textContent =
        "Dostępny dziennik detekcji. Brak zdjęcia lokalizacji.";
      save.textContent = "Zapisz odczyt DVR do Akt";
      return;
    }
    const img = new Image();
    img.src = pic.url;
    img.alt = info.name;
    media.replaceChildren(img);
    hasImage = true;
    note.textContent = [
      pic.area ? "Rekonstrukcja · okolica" : "Rekonstrukcja",
      pic.author,
      pic.license,
    ]
      .filter(Boolean)
      .join(" · ");
    if (pic.source_url) {
      const a = document.createElement("a");
      a.href = pic.source_url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = " Źródło ↗";
      note.append(a);
    }
  }
  return {
    map,
    preview,
    mount,
    update,
    dispose,
    chooseArchive(id) {
      mode = "archive";
      selectedPoi = id;
    },
  };
}

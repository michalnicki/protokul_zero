let current,
  view,
  districts,
  coast,
  streets = true;
export function unmount(reset) {
  current?.remove();
  current = null;
  if (reset) view = null;
}
export function valid({ coords }) {
  return (
    !!coords &&
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng) &&
    coords.lat >= 54.15 &&
    coords.lat <= 54.72 &&
    coords.lng >= 18.15 &&
    coords.lng <= 19.08
  );
}
export function mount(input, chosen, selectPlace, players = []) {
  const points = input.filter(valid);
  const el = document.querySelector("#atlas");
  const m = (current = L.map(el, {
    zoomControl: false,
    minZoom: 9,
    zoomSnap: 0.25,
    maxBounds: [
      [54.15, 18.15],
      [54.72, 19.08],
    ],
    maxBoundsViscosity: 1,
    maxZoom: 18,
    attributionControl: false,
  }));
  L.control.zoom({ position: "topright" }).addTo(m);
  const attribution = L.control.attribution({ prefix: false }).addTo(m);
  attribution.addAttribution("Granice dzielnic i gmin · GIS Support");
  const ll = (p) => [p.coords.lat, p.coords.lng];
  const fit = () =>
    points.length
      ? m.fitBounds(points.map(ll), {
          padding: [Math.min(96, el.clientWidth * 0.22), 30],
          maxZoom: 13,
          animate: false,
        })
      : m.setView([54.45, 18.55], 10);
  if (view) m.setView(view.center, view.zoom);
  else fit();
  m.on("moveend", () => {
    view = { center: m.getCenter(), zoom: m.getZoom() };
  });
  const selected = points.find((p) => p.poi_id === chosen);
  if (selected && !m.getBounds().pad(-0.08).contains(ll(selected)))
    m.panTo(ll(selected), { animate: false });
  const overlay = L.layerGroup().addTo(m);
  m.createPane("gminy").style.zIndex = "320";
  const land = L.layerGroup().addTo(m);
  coast ??= fetch("/coast.json").then((r) => r.json());
  coast
    .then((data) => {
      if (current !== m) return;
      L.geoJSON(data, { pane: "gminy", style, interactive: false }).addTo(land);
    })
    .catch(() => {
      coast = null;
    });
  const tags = L.layerGroup().addTo(m);
  const status = document.querySelector("#tileStatus");
  const tile = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    updateWhenIdle: true,
  });
  let occupied = [];
  function labels() {
    occupied = [];
    tags.clearLayers();
    if (streets) return;
    const z = m.getZoom();
    label([54.442, 18.508], "Sopot", "city");
    if (z < 12)
      for (const [name, y, x] of [
        ["Gdynia", 54.52, 18.46],
        ["Rumia", 54.57, 18.36],
        ["Reda", 54.606, 18.347],
        ["Wejherowo", 54.605, 18.239],
        ["Pruszcz Gdański", 54.26, 18.64],

        ["Gdańsk", 54.35, 18.602],
        ["Zatoka Gdańska", 54.48, 18.79],
      ])
        label([y, x], name, "city");
    else
      overlay.eachLayer((l) =>
        l.eachLayer((f) =>
          label(
            f.getBounds().getCenter(),
            f.feature.properties.name,
            "district",
          ),
        ),
      );
  }
  function label(pos, text, cls) {
    const { x, y } = m.latLngToContainerPoint(pos);
    const w = Math.min(60, text.length * 4.25 + 4);
    if (x < w || y < 12 || x > el.clientWidth - w || y > el.clientHeight - 21)
      return;
    if (
      occupied.some(
        (o) => Math.abs(x - o.x) < w + o.w && Math.abs(y - o.y) < 30,
      )
    )
      return;
    occupied.push({ x, y, w });
    L.marker(pos, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: cls, html: text, iconSize: [116, 18] }),
    }).addTo(tags);
  }
  const toggle = document.querySelector("#streets");
  function layer() {
    toggle.checked = streets;
    el.classList.toggle("online", streets);
    if (streets) tile.addTo(m);
    else tile.remove();
    status.textContent = streets
      ? "© OpenStreetMap"
      : "Brak kafli online · mapa lokalna";
    for (const g of [overlay, land]) g.eachLayer((l) => l.setStyle(style));
    labels();
  }
  function style(feature) {
    if (feature.properties.name === "Zatoka Gdańska")
      return {
        className: "bay",
        opacity: 0,
        fillOpacity: 0,
        interactive: false,
      };
    return {
      color: streets ? "#736859" : "#a8b7b7",
      opacity: 0.78,
      weight: 1.15,
      fillColor: "#e9e3ce",
      fillOpacity: streets ? 0 : 0.91,
      interactive: false,
    };
  }
  tile.on("tileerror", () => {
    if (current !== m || !streets) return;
    streets = false;
    layer();
    status.textContent = "Brak kafli · mapa lokalna";
  });
  toggle.onchange = () => {
    streets = toggle.checked;
    layer();
  };
  document.querySelector("#fit").onclick = fit;
  m.on("moveend", labels);
  layer();
  districts ??= fetch("/districts.json").then((r) => r.json());
  districts
    .then((data) => {
      if (m !== current) return;
      L.geoJSON(data, { style, interactive: false }).addTo(overlay);
      labels();
    })
    .catch(() => {
      districts = null;
      status.textContent = "Brak granic dzielnic";
    });

  const group = L.layerGroup().addTo(m);
  function draw() {
    group.clearLayers();
    const clusters = new Map();
    const camera = (p) => p.poi_id.startsWith("live-");
    for (const p of points) {
      const pt = m.project(ll(p)),
        single = p === selected || camera(p) || m.getZoom() >= 15;
      const key = single
        ? p.poi_id
        : Math.floor(pt.x / 38) + "," + Math.floor(pt.y / 38);
      if (!clusters.has(key)) clusters.set(key, []);
      clusters.get(key).push(p);
    }
    for (const rows of clusters.values()) {
      const p = rows[0],
        active = p === selected;
      if (rows.length > 1) {
        const bounds = L.latLngBounds(rows.map(ll));
        L.marker(bounds.getCenter(), {
          icon: L.divIcon({
            className: "cluster",
            html: String(rows.length),
            iconSize: [30, 30],
          }),
        })
          .addTo(group)
          .on("click", () =>
            m.setView(bounds.getCenter(), Math.min(16, m.getZoom() + 2)),
          );
        continue;
      }
      const title = document.createElement("span");
      title.textContent = p.name;
      L.marker(ll(p), {
        title: p.name,
        alt: p.name,
        zIndexOffset: camera(p) ? 1100 : active ? 500 : 0,
        icon: L.divIcon({
          className:
            "pin" +
            (active ? " chosen" : "") +
            (camera(p) ? " city-camera" : ""),
          html: camera(p)
            ? ""
            : "<i>" + (p.official ? "★" : p.hasCamera ? "◉" : "•") + "</i>",
          iconSize: [22, 22],
        }),
      })
        .addTo(group)
        .bindTooltip(title, {
          permanent: active,
          direction: "top",
          offset: [0, -10],
        })
        .on("click", () => selectPlace(p.poi_id));
    }
    for (const player of players
      .filter(valid)
      .filter(
        (p, i, list) => i === list.findIndex((x) => x.location === p.location),
      )) {
      const node = document.createElement("span");
      node.textContent = players
        .filter((x) => x.location === player.location)
        .map((x) => x.name)
        .join(" · ");
      L.marker(ll(player), {
        interactive: false,
        keyboard: false,
        zIndexOffset: 1600,
        icon: L.divIcon({
          className: "patrol",
          html: node,
          iconSize: [96, 18],
          iconAnchor: [48, -12],
        }),
      }).addTo(group);
    }
  }
  draw();
  m.on("zoomend", draw);
  const resize = new ResizeObserver(() => {
    if (current === m) m.invalidateSize({ pan: false });
  });
  resize.observe(el);
  m.once("unload", () => resize.disconnect());
}

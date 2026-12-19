let current,
  view,
  districts,
  streets = false;
export function unmount(reset) {
  current?.remove();
  current = null;
  if (reset) view = null;
}
export function mount(points, chosen, selectPlace) {
  const el = document.querySelector("#atlas");
  const m = (current = L.map(el, {
    zoomControl: false,
    minZoom: 8,
    maxZoom: 18,
    attributionControl: false,
  }));
  L.control.zoom({ position: "topright" }).addTo(m);
  const attribution = L.control.attribution({ prefix: false }).addTo(m);
  attribution.addAttribution("Granice: Gdańsk i Gdynia");
  const ll = (p) => [p.coords.lat, p.coords.lng];
  const fit = () =>
    points.length
      ? m.fitBounds(points.map(ll), {
          padding: [Math.min(96, el.clientWidth * 0.29), 48],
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
    if (z < 12)
      for (const [name, y, x] of [
        ["Gdynia", 54.52, 18.507],
        ["Sopot", 54.442, 18.555],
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
    status.textContent = streets ? "© OpenStreetMap" : "Mapa lokalna";
    overlay.eachLayer((l) => l.setStyle(style()));
    labels();
  }
  function style() {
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
  for (const p of points) {
    const active = p === selected;
    const title = document.createElement("span");
    title.textContent = p.name;
    const marker = L.marker(ll(p), {
      title: p.name,
      alt: p.name,
      zIndexOffset: active ? 500 : 0,
      icon: L.divIcon({
        className: active ? "pin chosen" : "pin",
        iconSize: [22, 22],
      }),
    })
      .addTo(m)
      .bindTooltip(title, {
        permanent: active,
        direction: "top",
        offset: [0, -10],
      });
    marker.on("click", () => selectPlace(p.poi_id));
  }
  const resize = new ResizeObserver(() => {
    if (current === m) m.invalidateSize({ pan: false });
  });
  resize.observe(el);
  m.once("unload", () => resize.disconnect());
}

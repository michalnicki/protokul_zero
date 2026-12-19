const scenes = await fetch("/scenes.json").then((r) => r.json());
const destinations = {
  docs: [1, "Akta"],
  pins: [2, "Tablica"],
  map: [3, "Mapa"],
  camera: [4, "Laptop"],
  web: [8, "Po Drodze"],
  board: [9, "Notatnik"],
  report: [7, "Wniosek"],
};
export function room() {
  return (
    '<div class="room">' +
    Object.entries(destinations)
      .map(([key, [page, title]]) => {
        const [x, y, w, h] = scenes[key].hit;
        return `<button class="hot" aria-label="${title}" data-do="page:${page}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"><i></i><span>${title}</span></button>`;
      })
      .join("") +
    "</div>"
  );
}
const paths = [
  "M3 19V5h18v14H3ZM3 14h18M8 14V9h8v5",
  "M2 19V5h7l3 3h10v11H2ZM2 11h20",
  "M3 3h7v7H3zM14 14h7v7h-7zM14 6h4v4M10 18H6v-4",
  "M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15",
  "M3 4h18v13H3zM1 20h22M8 9l2 2-2 2m4 0h4",
  "M2 8l10-5 10 5H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 20h20",
  "M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 12h6",
  "M5 2h10l4 4v16H5zM14 2v5h5M9 12h6m-6 4h5",
  "M6 2h12v20H6zM11 18h2",
  "M6 3h14v18H6zM3 7h5m-5 5h5m-5 5h5M12 8h4m-4 4h3",
  "M3 4h18v16H3zM7 8h10M7 12h10M7 16h6",
];
export function navigation(pages, tab) {
  return pages
    .map(
      (x, j) =>
        `<button data-do="page:${j}" ${tab === x ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[j]}"/></svg>${x}</button>`,
    )
    .join("");
}
export function frame(index, html) {
  const id = [
    "office",
    "docs",
    "pins",
    "map",
    "camera",
    "camera",
    "camera",
    "report",
    "web",
    "board",
    "docs",
  ][index];
  const scene = scenes[id];
  const [x, y, w, h] = scene.area;
  return `<div class="scene ${id}" style="background-image:url('/assets/${scene.file}')"><div class="surface" style="--x:${(100 * x) / 1672}%;--y:${(100 * y) / 941}%;--w:${(100 * w) / 1672}%;--h:${(100 * h) / 941}%">${html}</div></div>`;
}

// Only the fragments explicitly selected by the team are highlighted.
// Keep the original text node intact for exact offsets and selections.
export function highlights(blocks, docId) {
  if (!CSS.highlights) return;
  CSS.highlights.delete("marked");
  const node = document.querySelector("#paper")?.firstChild;
  if (!node) return;
  const marker = new Highlight();
  for (const b of blocks) {
    if (
      b.docId !== docId ||
      node.data.slice(b.startOffset, b.endOffset) !== b.quote
    )
      continue;
    const r = new Range();
    r.setStart(node, b.startOffset);
    r.setEnd(node, b.endOffset);
    marker.add(r);
  }
  CSS.highlights.set("marked", marker);
}

let wires;
export function threads(links) {
  wires?.disconnect();
  const grid = document.querySelector(".pins .grid");
  if (!grid || !links.length) return;
  const nodes = new Map(
    [...grid.querySelectorAll("article")].map((node) => [
      node.dataset.item,
      node,
    ]),
  );
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  grid.prepend(svg);
  function draw() {
    svg.replaceChildren();
    for (const { from, to } of links) {
      const a = nodes.get(from),
        b = nodes.get(to);
      if (!a || !b) continue;
      const line = document.createElementNS(svg.namespaceURI, "line");
      for (const [i, n] of [
        [1, a],
        [2, b],
      ]) {
        line.setAttribute("x" + i, n.offsetLeft + n.offsetWidth / 2);
        line.setAttribute("y" + i, n.offsetTop + 2);
      }
      svg.append(line);
    }
  }
  wires = new ResizeObserver(draw);
  wires.observe(grid);
  for (const n of nodes.values()) wires.observe(n);
  draw();
}

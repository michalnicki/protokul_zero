import fs from "node:fs";
import { createHash } from "node:crypto";
const layout = new URL("../../server-data/card_layout.json", import.meta.url);
const parts = fs.existsSync(layout)
  ? JSON.parse(fs.readFileSync(layout, "utf8"))
  : {};

export function calendar(t, c) {
  const date = c.start.slice(0, 10),
    target = Date.parse(date);
  const base = Date.parse(t.start_iso?.slice(0, 10) || date);
  return (text) =>
    typeof text !== "string"
      ? text
      : text.replace(
          /\b(?:\d{2}\.\d{2}\.\d{4}|\d{4}-\d{2}-\d{2})(?:[ T]\d\d:\d\d(?::\d\d)?)?/g,
          (m) => {
            const raw = m.slice(0, 10),
              pl = raw.includes("."),
              source = Date.parse(
                pl ? raw.split(".").reverse().join("-") : raw,
              );
            if (!Number.isFinite(source)) return m;
            const ts = target + Math.min(0, source - base);
            const value = new Date(ts).toISOString().slice(0, 10);
            let time = m.slice(10);
            if (
              ts === target &&
              time &&
              time.slice(1) > c.start.slice(11, 11 + time.length - 1)
            )
              time = time[0] + c.start.slice(11, 11 + time.length - 1);
            return (pl ? value.split("-").reverse().join(".") : value) + time;
          },
        );
}
const original = new WeakMap();
function partition(d) {
  if (original.has(d)) return original.get(d);
  const text = d.raw_text,
    lines = text.split("\n");
  const index = parts[createHash("sha256").update(text).digest("hex")] || [
    [0, d.title],
  ];
  const ranges = index.map(([line, title], i) => {
    const left = line ? lines.slice(0, line).join("\n").length + 1 : 0;
    const right =
      i + 1 < index.length
        ? lines.slice(0, index[i + 1][0]).join("\n").length
        : text.length;
    return { left, right, title, id: d.doc_id + (i ? "_PART" + (i + 1) : "") };
  });
  original.set(d, ranges);
  return ranges;
}
// Map each original character boundary through edits before projecting anchors.
// Length changes in dates, aliases or deleted editorial asides cannot move a quote.
export function splitRecord(d, edit) {
  const result = [];
  for (const { left, right, title, id } of partition(d)) {
    const source = d.raw_text.slice(left, right);
    let text = "",
      pos = 0;
    const offsets = [];
    for (const match of source.matchAll(
      /\s*\([^()\n]*![^()\n]*\)|[ \t]+(?=[.,;])|!/gm,
    )) {
      const end = match.index;
      for (let i = pos; i <= end; i++) offsets[i] = text.length + i - pos;
      text += source.slice(pos, end);
      pos = end + match[0].length;
      for (let i = end; i <= pos; i++) offsets[i] = text.length;
    }
    for (let i = pos; i <= source.length; i++)
      offsets[i] = text.length + i - pos;
    text += source.slice(pos);
    const raw_text = edit(text).trim();
    if (!raw_text) throw Error("Empty record");
    const anchors = d.hidden_evidence_anchors
      .filter((a) => a.start_offset >= left && a.start_offset < right)
      .map((a) => {
        const begin = offsets[a.start_offset - left],
          end = offsets[a.end_offset - left];
        const expected = edit(text.slice(0, begin)).trimStart().length;
        const span = raw_text
          .slice(expected, edit(text.slice(0, end)).trimStart().length)
          .trim();
        const start_offset = raw_text.startsWith(span, expected)
          ? expected
          : raw_text.indexOf(span);
        if (!span || start_offset < 0 || a.end_offset > right)
          throw Error("Invalid evidence span");
        return {
          ...a,
          exact_span_text: span,
          start_offset,
          end_offset: start_offset + span.length,
        };
      });
    result.push({
      ...d,
      doc_id: id,
      title: edit(title),
      raw_text,
      hidden_evidence_anchors: anchors,
    });
  }
  return result;
}

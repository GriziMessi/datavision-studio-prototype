import { batches, labels } from "../mocks/catalog";
import { getRows, namespace, type Batch } from "./importModel";
import { markStored } from "./catalogStore";
export type Point = [number, number];
export type Mark = { points: Point[]; label: number; box: boolean };
export type Task = {
  batch: number;
  asset?: string;
  frame: number;
  status: number;
  marks: Mark[];
  view: number;
  tags: string;
  version: number;
  dirty: boolean;
  approved?: boolean;
  returned?: boolean;
  submitted?: number;
  archived?: boolean;
};
export const key = namespace + "annotations";
export let data: Task[] = [];
export const base = new Map(batches.map((b) => [b.i, b.done]));
export function batchLabels(b?: Batch) {
  return b?.names.length ? b.names : labels;
}
export function taskLabels(r: Task) {
  return batchLabels(getRows().find((b) => b.i === r.batch));
}
function asset(r: Task) {
  return r.asset
    ? getRows()
        .find((b) => b.i === r.batch)
        ?.assets.get(r.asset)
    : undefined;
}
export function fileName(r: Task) {
  const n = asset(r)?.name;
  return n
    ? n.split(/[\\/]/).pop()!
    : "IMG_" + String(r.frame + 1).padStart(4, "0") + ".png";
}
export const views = ["", "无人机", "摄像头", "手机"];
export function sync(next: Task[]) {
  data = next;
  const counts = new Map(base);
  for (const r of data)
    if (r.status === 1) counts.set(r.batch, (counts.get(r.batch) || 0) + 1);
  for (const b of getRows()) b.done = counts.get(b.i) ?? 0;
  for (const id of new Set(data.filter((r) => r.archived).map((r) => r.batch)))
    markStored(id);
}
export function saveTasks(next: Task[]) {
  sync(next);
  try {
    localStorage.setItem(key, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}
try {
  sync(JSON.parse(localStorage.getItem(key) || "[]"));
} catch {}
export function reviewBatch() {
  const active = new Set(getRows().map((b) => b.i));
  const pending = data.filter(
    (r) => r.status === 1 && !r.approved && active.has(r.batch),
  );
  return (
    pending.sort((a, b) => (b.submitted || 0) - (a.submitted || 0))[0]?.batch ??
    getRows().find((b) => b.done)?.i ??
    -1
  );
}
export const colors = [
  "#18c8ff",
  "#bd8bff",
  "#ffc642",
  "#fb7295",
  "#34dfa1",
  "#ff8840",
];
export function road(frame: number, marks: Mark[] = []) {
  const i = frame % 15,
    x = [
      428, 137, 391, 104, 446, 160, 367, 97, 420, 141, 404, 118, 440, 177, 380,
    ][i],
    y = 92 + (i % 4) * 14;
  const sign = [
    '<path d="M0 -56L57 43H-57Z" fill="white" stroke="#e14336" stroke-width="9" stroke-linejoin="round"/><path d="M0 -20V11M0 17V25" stroke="#182132" stroke-width="10"/>',
    '<circle r="49" fill="white" stroke="#db4239" stroke-width="10"/><text y="14" font-size="43" font-family="Arial" font-weight="bold" text-anchor="middle">' +
      (30 + i * 5) +
      "</text>",
    '<rect x="-51" y="-51" width="102" height="102" rx="7" fill="#24559e" stroke="white" stroke-width="5"/><text y="28" text-anchor="middle" font-family="Arial" font-size="80" font-weight="bold" fill="white">P</text>',
  ][[0, 1, 2, 1, 0, 2, 2, 0, 1, 1, 0, 2, 1, 0, 2][i]];
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 544 302" width="544" height="302"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="' +
    ["#7db7e0", "#adc4d8", "#f3bc8d"][i % 3] +
    '"/><stop offset="1" stop-color="#fffaeb"/></linearGradient></defs><rect width="544" height="302" fill="url(#s)"/><circle cx="' +
    (x > 270 ? 100 : 430) +
    '" cy="66" r="26" fill="#fff4cf"/><path d="M0 169L105 75 206 151 332 97 468 165 544 86V302H0Z" fill="#7897a4"/><path d="M0 144Q160 190 287 164T544 129V302H0Z" fill="#618e71"/><path d="M0 206L544 186V302H0Z" fill="#a4b56b"/><path d="M252 185H284L489 302H30Z" fill="#535f6a"/><path d="M257 185L54 302M280 185L464 302" stroke="white" stroke-width="3"/><path d="M268 190L254 302" stroke="#fff6bb" stroke-width="5" stroke-dasharray="17 14"/><g transform="translate(' +
    x +
    " " +
    y +
    ')"><rect x="-5" width="10" height="' +
    (247 - y) +
    '" fill="#58616c"/>' +
    sign +
    "</g>" +
    marks
      .map(
        (m) =>
          '<polygon points="' +
          m.points.join(" ") +
          '" stroke="' +
          colors[m.label % colors.length] +
          '" stroke-width="3" fill="' +
          colors[m.label % colors.length] +
          '" fill-opacity=".15"/>',
      )
      .join("") +
    "</svg>";
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

export function seedTags(b: Batch, i: number) {
  const original = base.get(b.i) ?? 0;
  return original === 92
    ? [
        ...(i < 76 ? [2] : []),
        ...(i >= 70 ? [4] : []),
        ...(i % 12 === 0 ? [3] : []),
        ...(i % 8 === 4 ? [5] : []),
      ]
    : [2 + (i % 4), ...(i % 5 ? [2] : [])].filter(
        (x, j, a) => a.indexOf(x) === j,
      );
}
export function taskImage(r: Task, show = true) {
  const k = asset(r)?.imageKey;
  const src = k ? localStorage.getItem(namespace + k) : null;
  if (!src) return road(r.frame, show ? r.marks : []);
  if (!show || !r.marks.length) return src;
  const marks = r.marks
    .map(
      (m) =>
        '<polygon points="' +
        m.points.join(" ") +
        '" fill="' +
        colors[m.label % colors.length] +
        '" stroke="' +
        colors[m.label % colors.length] +
        '" fill-opacity=".15" stroke-width="3"/>',
    )
    .join("");
  return (
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="544" height="302"><image href="' +
        src +
        '" width="544" height="302"/>' +
        marks +
        "</svg>",
    )
  );
}

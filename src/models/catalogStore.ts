import { labels } from "../mocks/catalog";
import {
  addRow,
  getRows,
  removeRows,
  readLocal,
  writeLocal,
  persistRows,
} from "./importModel";

export type CatalogRow = ReturnType<typeof getRows>[number];
export type TrashRecord = Pick<
  CatalogRow,
  "i" | "id" | "name" | "num" | "done" | "stored"
> & { deleted: string; expires: string; days: number; reason: string };
const removed = readLocal("removed", new Map<number, CatalogRow>());
const created = readLocal("created", new Map<number, string>());
const storedIds = new Set(
  getRows()
    .filter((b) => b.stored)
    .map((b) => b.i),
);
const reason = "批次中心移入回收站";
const stamp = (d: Date) => d.toLocaleString("zh-CN", { hour12: false });
let trash: TrashRecord[] = [
  "框-1-1209-1",
  "分割-1-1204-1",
  "分割-1-1202-3",
  "框-2-1130",
  "框-2-1130",
  "框-1-1130",
  "框-1-1123",
].map((s, n) => {
  const age = [8, 12, 14, 15, 16, 16, 23][n];
  const d = new Date();
  d.setDate(d.getDate() - age);
  const end = new Date(d);
  end.setDate(d.getDate() + 30);
  return {
    name: "演示相机-" + s,
    i: -n - 1,
    id:
      (0xcde00010 + n * 0x119ab42).toString(16) +
      "-4201-42ab-92ac-" +
      (279803209219 + n),
    num: n ? 200 : 0,
    done: 0,
    stored: false,
    deleted: stamp(d),
    expires: stamp(end),
    days: 30 - age,
    reason,
  };
});
trash = readLocal("trash", trash);
function persist() {
  persistRows();
  writeLocal("trash", trash);
  writeLocal("removed", removed);
  writeLocal("created", created);
}
export const getTrash = () =>
  trash.map((row) => ({
    ...row,
    days: Math.max(
      0,
      Math.ceil((new Date(row.expires).getTime() - Date.now()) / 86400000),
    ),
  }));
export const getCatalog = () => getRows();
export function createdAt(b: CatalogRow) {
  return (
    created.get(b.i) ??
    "2026/12/" +
      Math.max(1, 11 - Math.floor(b.i / 6)) +
      " 17:16:" +
      String(b.i % 60).padStart(2, "0")
  );
}
export function createRow(name: string, seg: boolean, tags: string[]) {
  const row = addRow(name, seg, tags);
  created.set(row.i, stamp(new Date()));
  persist();
  return row;
}
export const isStored = (id: number) => storedIds.has(id);
export function markStored(id: number) {
  const b = getRows().find((b) => b.i === id);
  if (!b?.done || removed.has(id)) return;
  if (b.stored) return;
  b.stored = true;
  persistRows();
  storedIds.add(id);
}
export function moveToTrash(ids: number[]) {
  const selected = new Set(ids);
  const chosen = getRows().filter((b) => selected.has(b.i));
  const now = new Date(),
    end = new Date(now);
  end.setDate(now.getDate() + 30);
  for (const b of chosen) {
    removed.set(b.i, b);
    const { i, id, name, done, num, stored } = b;
    trash.unshift({
      i,
      id,
      name,
      done,
      num,
      stored,
      reason,
      deleted: stamp(now),
      expires: stamp(end),
      days: 30,
    });
  }
  removeRows(chosen.map((b) => b.i));
  persist();
  return chosen.length;
}
export function restoreRows(ids: number[]) {
  const selected = new Set(ids);
  const chosen = getTrash().filter((b) => selected.has(b.i) && b.days > 0);
  for (const record of chosen) {
    const old = removed.get(record.i);
    if (old) {
      // Keep the original ID, attributes, activity and review link intact.
      Object.assign(addRow(old.name, old.seg, old.names), old);
      removed.delete(record.i);
      if (old.stored) storedIds.add(old.i);
    } else {
      const row = addRow(
        record.name,
        record.name.includes("分割"),
        record.num ? [...labels] : [],
      );
      Object.assign(row, {
        id: record.id,
        num: record.num,
        done: record.done,
        stored: record.stored,
      });
      created.set(row.i, record.deleted);
    }
  }
  trash = trash.filter((b) => !chosen.some((item) => item.i === b.i));
  persist();
  return chosen.length;
}

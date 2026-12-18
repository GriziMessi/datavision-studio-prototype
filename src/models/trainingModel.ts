import { getRows } from "./importModel";
import { records } from "./production";

export const fmt = (n: number) => n.toLocaleString("en-US");
export const two = (n: number) => String(n).padStart(2, "0");
export function stamp(t = Date.now()) {
  const d = new Date(t);
  return (
    two(d.getMonth() + 1) +
    "-" +
    two(d.getDate()) +
    " " +
    two(d.getHours()) +
    ":" +
    two(d.getMinutes())
  );
}
export function day(t = Date.now()) {
  const d = new Date(t);
  return String(d.getFullYear()) + two(d.getMonth() + 1) + two(d.getDate());
}
export function inWindow(t = Date.now()) {
  const h = new Date(t).getHours();
  return h >= 20 || h < 8;
}
function available() {
  return getRows()
    .filter((b) => b.stored && b.done)
    .map((b) => {
      const rows = records(b).filter((r) => r.approved);
      const counts = new Map<string, number>();
      for (const row of rows)
        for (const label of row.labels)
          counts.set(label, (counts.get(label) || 0) + 1);
      return {
        name: b.name,
        batch: b.i,
        ref: b.id,
        tags: [...counts.keys()],
        instances: [...counts.values()],
        count: rows.length,
        rows,
      };
    })
    .filter((b) => b.count && b.tags.length)
    .sort((a, b) => Number(!!b.rows[0].task) - Number(!!a.rows[0].task))
    .map((b, i) => ({ ...b, i }));
}
export let datasets = available();
export function refreshDatasets() {
  datasets = available();
  return datasets;
}
export function inventory(ids: number[]) {
  const seen = new Map<string, number>();
  for (const i of ids) {
    const b = datasets[i];
    b.tags.forEach((tag, j) =>
      seen.set(tag, (seen.get(tag) || 0) + b.instances[j]),
    );
  }
  return seen;
}
export function mergeTags(ids: number[], previous: number[], tags: string[]) {
  const before = inventory(previous);
  return Array.from(inventory(ids).keys()).filter(
    (x) => !before.has(x) || tags.includes(x),
  );
}
export function weightError(f?: Pick<File, "name" | "size">) {
  if (!f) return "";
  if (!/\.pt$/i.test(f.name) || !f.size) return "请选择非空的 .pt 权重文件。";
  if (f.size > 512 * 1024 ** 2) return "权重文件不能超过 512 MB。";
  return "";
}
export function inspect(ids: number[], tags: string[]) {
  const total = ids.reduce((sum, i) => sum + datasets[i].count, 0);
  const counts = inventory(ids);
  const usable = ids.reduce((sum, i) => {
    const b = datasets[i];
    return (
      sum +
      b.rows.filter((row) => row.labels.some((x) => tags.includes(x))).length
    );
  }, 0);
  const val = Math.round(usable * 0.1),
    test = val;
  const split = [usable - val - test, val, test];
  const classes = tags.map((name) => ({ name, count: counts.get(name) || 0 }));
  return {
    total,
    usable,
    split,
    classes,
    instances: classes.reduce((s, x) => s + x.count, 0),
  };
}
export const profiles = [
  { name: "accurate", size: 1280, epochs: 200, base: "yolov8s.pt" },
  { name: "balanced", size: 640, epochs: 150, base: "yolov8s.pt" },
  { name: "fast", size: 640, epochs: 100, base: "yolov8n.pt" },
];
export type Snapshot = {
  id: number;
  name: string;
  created: string;
  ids: number[];
  sources: string[];
  tags: string[];
  split: number[];
  instances: number;
  warnings: string[];
};
export type Config = { profile: number; weight: string; epochs: number };
export type Job = Config & {
  id: number;
  snapshot: Snapshot;
  created: string;
  started?: number;
  status: "queued" | "running" | "completed" | "cancelled";
  epoch: number;
  score?: number;
};
export interface TrainingState {
  snapshots: Snapshot[];
  jobs: Job[];
  uploads: { name: string; description: string }[];
}
export function makeSnapshot(
  id: number,
  name: string,
  ids: number[],
  tags: string[],
): Snapshot {
  const { split, instances, classes } = inspect(ids, tags);
  return {
    id,
    name,
    created: stamp(),
    ids: ids.map((i) => datasets[i].batch),
    sources: ids.map((i) => datasets[i].name),
    tags: [...tags],
    split,
    instances,
    warnings: classes.filter((c) => c.count < 50).map((c) => c.name),
  };
}
function makeJob(id: number, snapshot: Snapshot, config: Config): Job {
  return {
    id,
    created: stamp(),
    snapshot,
    ...config,
    status: "queued",
    epoch: 0,
  };
}
const defaults: Config = { profile: 2, weight: "部署默认权重", epochs: 100 };
export function initialState(): TrainingState {
  if (!datasets.length) return { snapshots: [], jobs: [], uploads: [] };
  const snapshots = Array.from({ length: 5 }, (_, j) => {
    const ids = datasets
      .slice(0, j === 0 ? 10 : j === 1 ? 2 : 1)
      .map((b) => b.i);
    const name = j === 0 ? "dataset-demo-5" : "dataset-demo-" + (5 - j);
    return {
      ...makeSnapshot(5 - j, name, ids, [...inventory(ids).keys()]),
      created: "12-11 17:" + two(41 - j),
    };
  });
  const jobs = Array.from(
    { length: 15 },
    (_, j): Job => ({
      ...makeJob(15 - j, snapshots[j % 5], defaults),
      created: "12-11 17:" + two(56 - j),
      status: "completed",
      epoch: 100,
      score: 0.54 - (j % 4) * 0.03,
    }),
  );
  // Two offline examples demonstrate priority changes without a real training service.
  jobs.unshift(
    makeJob(17, snapshots[1], defaults),
    makeJob(16, snapshots[0], { ...defaults, profile: 1, epochs: 150 }),
  );
  return { snapshots, jobs, uploads: [] };
}
export function enqueue(s: TrainingState, snap: Snapshot, config: Config) {
  if (
    s.jobs.some(
      (j) =>
        j.snapshot.id === snap.id &&
        (j.status === "queued" || j.status === "running"),
    )
  )
    return s;
  const job = makeJob(
    Math.max(0, ...s.jobs.map((j) => j.id)) + 1,
    snap,
    config,
  );
  const first = s.jobs.findIndex(
    (j) => j.status === "completed" || j.status === "cancelled",
  );
  const jobs = s.jobs.slice();
  jobs.splice(first < 0 ? jobs.length : first, 0, job);
  return { ...s, jobs };
}
export function priority(s: TrainingState, id: number) {
  const job = s.jobs.find((j) => j.id === id && j.status === "queued");
  return job ? { ...s, jobs: [job, ...s.jobs.filter((j) => j.id !== id)] } : s;
}
export function cancel(s: TrainingState, id?: number) {
  const jobs = s.jobs.map((j): Job => {
    if (
      id === undefined
        ? j.status === "queued"
        : j.id === id && ["queued", "running"].includes(j.status)
    )
      return { ...j, status: "cancelled" };
    return j;
  });
  return { ...s, jobs };
}
// Recompute from elapsed time when the training page is revisited.
export function tick(s: TrainingState, now: number, startId?: number) {
  const running = s.jobs.find((j) => j.status === "running");
  if (running) {
    const epoch = Math.min(
      running.epochs,
      Math.floor(((now - (running.started ?? now)) * running.epochs) / 24000),
    );
    if (epoch <= running.epoch) return s;
    const jobs = s.jobs.map(
      (j): Job =>
        j === running
          ? {
              ...j,
              epoch,
              score: (0.58 * epoch) / j.epochs,
              status: epoch >= j.epochs ? "completed" : "running",
            }
          : j,
    );
    if (epoch < running.epochs) return { ...s, jobs };
    s = { ...s, jobs };
  }
  if (startId === undefined && !inWindow(now)) return s;
  const next = s.jobs.find(
    (j) => j.status === "queued" && (startId === undefined || j.id === startId),
  );
  if (!next) return s;
  const jobs = s.jobs.map(
    (j): Job => (j === next ? { ...j, status: "running", started: now } : j),
  );
  return { ...s, jobs };
}

import { getRows } from "./importModel";
import {
  batchLabels,
  seedTags,
  taskLabels,
  data,
  type Task,
} from "./annotation";

type Batch = ReturnType<typeof getRows>[number];
export type RecordImage = {
  device: number;
  labels: string[];
  types: number[];
  task?: Task;
  approved: boolean;
};
export const devices = ["摄像头", "无人机", "手机", "未配置"];
const deviceOf = (view: number) => [2, 1, 3, 0].indexOf(view);
export function records(b: Batch): RecordImage[] {
  const current = data.filter((t) => t.batch === b.i && t.status === 1);
  const names = batchLabels(b);
  const seed = Array.from(
    { length: Math.max(0, b.done - current.length) },
    (_, i) => {
      const tags = seedTags(b, i);
      return {
        device: 1,
        labels: tags.map((j) => names[j]),
        types: tags.map(() => (b.seg ? 2 : 1)),
        approved: true,
      };
    },
  );
  return [
    ...current.map((task) => ({
      device: deviceOf(task.view),
      labels: task.marks.map((m) => taskLabels(task)[m.label]),
      types: task.marks.map((m) => (m.box ? 1 : 2)),
      task,
      approved: !!task.approved,
    })),
    ...seed,
  ];
}
export function summary() {
  const totals = [0, 0, 0, 0],
    images = [0, 0, 0, 0],
    instances = [0, 0, 0, 0];
  const details = new Map<
    string,
    {
      name: string;
      d: number;
      type: number;
      count: number;
      images: number;
      examples: Task[];
    }
  >();
  let pending = 0,
    done = 0,
    total = 0;
  for (const b of getRows()) {
    total += b.num;
    const rows = records(b);
    done += rows.length;
    const remaining = Math.max(0, b.num - rows.length);
    const completed = new Set(rows.map((r) => r.task?.asset));
    const attrs = Array.from(b.assets)
      .filter(([key]) => !completed.has(key))
      .map(([, a]) => a)
      .slice(0, remaining);
    for (const a of attrs) totals[deviceOf(a.view)]++;
    totals[deviceOf(b.original.view || 1)] += remaining - attrs.length;
    for (const r of rows) {
      const d = r.device;
      totals[d]++;
      images[d]++;
      if (!r.approved) pending++;
      const seen = new Set<string>();
      r.labels.forEach((name, j) => {
        const type = r.types[j],
          key = JSON.stringify([d, name, type]);
        const row = details.get(key) ?? {
          d,
          name,
          type,
          count: 0,
          images: 0,
          examples: [] as Task[],
        };
        row.count++;
        instances[d]++;
        if (!seen.has(key)) {
          seen.add(key);
          row.images++;
          if (r.task) row.examples.push(r.task);
        }
        details.set(key, row);
      });
    }
  }
  const rate = (n: number, k: number) =>
    (k ? (n * 100) / k : 0).toFixed(1) + "%";
  return {
    totals,
    images,
    instances,
    pending,
    done,
    total,
    details: [...details.values()],
    rate,
  };
}

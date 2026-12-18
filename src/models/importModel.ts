import { batches, labels } from "../mocks/catalog";

const equipment =
  "person truck_crane crawler_crane tower_crane boom crane_hook hook_connected_cage excavator excavator_bucket rotary_drilling_rig drilling_mast slope_slump slope foundation_pit material_pile abutment guardrail_post hanging_basket pier_cap_beam wet_joint gantry_crane bridge_launching_girder outrigger tunnel_portal frame_girder slope_scaffold".split(
    " ",
  );
export const presets = Array.from(
  new Set([
    ..."signboard_lodging construction_fence_lodging water_filled_barrier_lodging helmet no_vest yellow_worker person vest head nohelmet pedestrian people".split(
      " ",
    ),
    ...equipment,
    ...labels,
    ..."vehicle car bus truck bicycle motorcycle fence road cone pedestrian_crossing traffic_light worker barrier bridge tunnel signboard building".split(
      " ",
    ),
  ]),
).slice(0, 60);
export const parseTags = (s: string) =>
  Array.from(
    new Set(
      s
        .split(/[,，、\n]/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  );
export const views = ["不配置", "无人机", "摄像头", "手机"];
export const isImage = (s: string) => /\.(png|jpe?g|webp|bmp)$/i.test(s);
export type Item = {
  image?: string;
  name: string;
  key?: string;
  error?: string;
};
type Attrs = { imageKey?: string; name?: string; view: number; tags: string[] };
type Entry = {
  name: string;
  status: "成功" | "阻断" | "重复";
  note: string;
  key?: string;
};
export type Batch = (typeof batches)[number] & {
  names: string[];
  original: Attrs;
  assets: Map<string, Attrs>;
  entries: Entry[];
};
function copyBatch(b: (typeof batches)[number], names: string[]): Batch {
  return {
    ...b,
    names,
    tags: names.length,
    original: { view: 0, tags: names },
    assets: new Map(),
    entries: [],
  };
}
export const namespace =
  "studio-abc:" +
  (typeof location === "undefined" ? "" : location.pathname) +
  ":";
export function readLocal<T>(name: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(namespace + name);
    return raw
      ? JSON.parse(raw, (_, v) => (v?.mapEntries ? new Map(v.mapEntries) : v))
      : fallback;
  } catch {
    return fallback;
  }
}
export function writeLocal(name: string, value: unknown) {
  try {
    localStorage.setItem(
      namespace + name,
      JSON.stringify(value, (_, v) =>
        v instanceof Map ? { mapEntries: Array.from(v) } : v,
      ),
    );
    return true;
  } catch {
    return false;
  }
}
let next = batches[batches.length - 1].i + 1;
let rows = batches.map((b) =>
  copyBatch(b, b.tags === 26 ? equipment : labels.slice(0, b.tags)),
);
const restored = readLocal<{ rows: Batch[]; next: number } | null>(
  "rows",
  null,
);
if (restored) {
  rows = restored.rows;
  next = restored.next;
}
export function persistRows() {
  return writeLocal("rows", { rows, next });
}
export const getRows = () => rows.slice();
export function addRow(name: string, seg: boolean, names: string[]) {
  const i = next++;
  const id =
    crypto.randomUUID?.() ??
    (0xb5300000 + i).toString(16) + "-da18-4100-ba46-" + (246808130000 + i);
  const b = copyBatch(
    {
      name,
      i,
      id,
      seg,
      num: 0,
      done: 0,
      stored: false,
      type: seg ? "segmentation" : "detection",
      tags: names.length,
    },
    names,
  );
  rows = [b, ...rows];
  persistRows();
  return b;
}
export function removeRows(ids: number[]) {
  const chosen = new Set(ids);
  rows = rows.filter((b) => !chosen.has(b.i));
  persistRows();
  return getRows();
}
export function appendAttributes(b: Batch, view: number, tags: string[]) {
  const count = b.num - b.done;
  if (!count || b.stored) return 0;
  const patch = (a: Attrs) => ({
    ...a,
    view: view || a.view,
    tags: Array.from(new Set([...a.tags, ...tags])),
  });
  b.original = patch(b.original);
  b.assets.forEach((attrs, key) => b.assets.set(key, patch(attrs)));
  persistRows();
  return count;
}
export function ingest(
  b: Batch,
  items: Item[],
  source: string,
  view: number,
  tags: string[],
) {
  const records = items.map(({ name, key, error, image }): Entry => {
    if (b.stored || error || !key)
      return {
        name,
        status: "阻断",
        note: b.stored ? "批次已入库" : error || "文件不可用",
      };
    if (b.assets.has(key))
      return { name, status: "重复", note: "当前批次已存在该素材" };
    let imageKey: string | undefined;
    if (image) {
      imageKey = "img:" + b.id + ":" + b.assets.size;
      try {
        const keys = Object.keys(localStorage).filter((k) =>
          k.startsWith(namespace + "img:"),
        );
        if (
          keys.reduce(
            (n, k) => n + (localStorage.getItem(k)?.length || 0),
            image.length,
          ) > 3200000
        )
          throw Error();
        localStorage.setItem(namespace + imageKey, image);
      } catch {
        return { name, status: "阻断", note: "Local storage full" };
      }
    }
    b.assets.set(key, { view, tags, name, imageKey });
    b.num++;
    return { name, key, status: "成功", note: source };
  });
  b.entries = records.concat(b.entries);
  persistRows();
  return records.filter((x) => x.status === "成功").length;
}
export async function fileItems(
  files: File[],
  folder: boolean,
): Promise<Item[]> {
  const selected = folder ? files.filter((f) => isImage(f.name)) : files;
  const result: Item[] = selected.map((f) => ({
    name: f.webkitRelativePath || f.name,
    key:
      "image:" +
      [f.webkitRelativePath || f.name, f.size, f.lastModified].join(":"),
    error: !isImage(f.name)
      ? "不支持的图片格式"
      : !f.size
        ? "文件为空"
        : undefined,
  }));
  for (const [i, file] of selected.entries()) {
    const item = result[i];
    if (item.error) continue;
    try {
      const img = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = 544;
      canvas.height = 302;
      const ctx = canvas.getContext("2d")!;
      const ratio = Math.min(544 / img.width, 302 / img.height);
      ctx.fillStyle = "#172330";
      ctx.fillRect(0, 0, 544, 302);
      ctx.drawImage(
        img,
        (544 - img.width * ratio) / 2,
        (302 - img.height * ratio) / 2,
        img.width * ratio,
        img.height * ratio,
      );
      img.close();
      item.image = canvas.toDataURL("image/jpeg", 0.8);
    } catch {
      item.error = "文件不可用";
    }
  }
  return result;
}
export function urlItem(raw: string, kind: string): Item {
  const u = new URL(raw.trim());
  if (!["http:", "https:"].includes(u.protocol) || !u.hostname)
    throw Error("请输入有效的 HTTP 或 HTTPS 图片直链");
  // URL credentials, fragments and signed query parameters never enter the log.
  return {
    name: u.pathname.split("/").pop() || kind,
    key: "url:" + u.origin + u.pathname,
  };
}

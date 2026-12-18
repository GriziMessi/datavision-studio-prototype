import { taskImage, type Task } from "../models/annotation";
// Store the small offline PNGs as-is. Files remain in memory until the download.
const encode = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, v) => {
  for (let bit = 0; bit < 8; bit++) v = (v >>> 1) ^ (v & 1 ? 0xedb88320 : 0);
  return v;
});
function crc32(bytes: Uint8Array) {
  let value = -1;
  for (const byte of bytes)
    value = crcTable[(value ^ byte) & 255] ^ (value >>> 8);
  return ~value;
}
function zip(files: Map<string, Uint8Array>) {
  const parts: Uint8Array[] = [],
    directory: Uint8Array[] = [];
  let offset = 0,
    length = 0;
  for (const [path, file] of files) {
    const name = encode.encode(path);
    const header = new Uint8Array(30 + name.length);
    const local = new DataView(header.buffer);
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x800, true);
    local.setUint16(12, 33, true); // 1980-01-01, the earliest DOS date
    local.setUint32(14, crc32(file), true);
    local.setUint32(18, file.length, true);
    local.setUint32(22, file.length, true);
    local.setUint16(26, name.length, true);
    header.set(name, 30);
    parts.push(header, file);

    const record = new Uint8Array(46 + name.length);
    const central = new DataView(record.buffer);
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    record.set(header.subarray(4, 30), 6);
    central.setUint32(42, offset, true);
    record.set(name, 46);
    directory.push(record);
    offset += header.length + file.length;
    length += record.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.size, true);
  end.setUint16(10, files.size, true);
  end.setUint32(12, length, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: "application/zip" });
}

type ReviewImage = {
  task?: Task;
  i: number;
  name: string;
  tags: number[];
  viewpoint: string;
};
type Scope = { name: string; id: string; type: string; seg: boolean };
export async function reviewArchive(
  b: Scope,
  rows: ReviewImage[],
  classes: string[],
) {
  const files = new Map<string, Uint8Array>();
  files.set("classes.txt", encode.encode(classes.join("\n")));
  files.set(
    "dataset.json",
    encode.encode(
      JSON.stringify({
        demo: true,
        batch: b.name,
        id: b.id,
        type: b.type,
        classes,
        images: rows.map((row) =>
          row.task
            ? {
                ...row,
                originalName: row.name,
                name: "asset_" + row.task.frame + ".png",
              }
            : row,
        ),
      }),
    ),
  );
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext("2d")!;
  for (const { name: originalName, i, tags, task } of rows) {
    const name = task ? "asset_" + task.frame + ".png" : originalName;
    if (task) {
      const img = new Image();
      img.src = taskImage(task, false);
      await img.decode();
      ctx.drawImage(img, 0, 0, 320, 180);
      const lines = task.marks.map((m) => {
        const x = m.points.map((p) => p[0]),
          y = m.points.map((p) => p[1]);
        const l = Math.min(...x),
          t = Math.min(...y),
          w = Math.max(...x) - l,
          h = Math.max(...y) - t;
        const values = b.seg ? m.points.flat() : [l + w / 2, t + h / 2, w, h];
        return [
          m.label,
          ...values.map((v, k) => (v / (k % 2 ? 302 : 544)).toFixed(6)),
        ].join(" ");
      });
      files.set(
        "labels/" + name.replace(".png", ".txt"),
        encode.encode(lines.join("\n")),
      );
      files.set(
        "images/" + name,
        Uint8Array.from(atob(canvas.toDataURL().split(",")[1]), (c) =>
          c.charCodeAt(0),
        ),
      );
      continue;
    }

    const left = 12 + ((i * 23) % 60);
    ctx.fillStyle = "#71825b";
    ctx.fillRect(0, 0, 320, 180);
    ctx.save();
    ctx.translate((left + 15.5) * 3.2, 90);
    ctx.rotate((((i % 3) * 8 - 7) * Math.PI) / 180);
    ctx.fillStyle = "#777a7d";
    ctx.fillRect(-50, -140, 100, 280);
    ctx.fillStyle = "#bfc0ad";
    ctx.fillRect(-1, -140, 2, 280);
    ctx.restore();
    ctx.fillStyle = "#ffffff";
    ctx.fillText("DEMO   " + b.id.slice(0, 8) + "   " + name, 8, 169);
    const annotations = tags.map((tag, j) => {
      const x = Math.round(left * 3.2) + j * 18,
        y = Math.round(((i % 3) * 12 + 20) * 1.8) + j * 12;
      ctx.fillStyle = ["#c45445", "#3673ad", "#e2b240"][tag % 3];
      ctx.fillRect(x, y, 16, 14);
      const coords = b.seg
        ? [x, y, x + 16, y, x + 16, y + 14, x, y + 14]
        : [x + 8, y + 7, 16, 14];
      return [
        tag,
        ...coords.map((v, k) => (v / (k % 2 ? 180 : 320)).toFixed(6)),
      ].join(" ");
    });
    files.set(
      "labels/" + name.replace(/\.png$/, ".txt"),
      encode.encode(annotations.join("\n")),
    );
    const png = atob(canvas.toDataURL("image/png").split(",")[1]);
    files.set(
      "images/" + name,
      Uint8Array.from(png, (c) => c.charCodeAt(0)),
    );
  }
  return zip(files);
}

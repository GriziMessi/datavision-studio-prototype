import { isImage, type Item } from "../models/importModel";
const fail = (): never => {
  throw Error("无法读取数据集目录，请选择完整、未加密的 ZIP 文件。");
};
async function read(f: Blob, start: number, length: number) {
  if (start < 0 || start + length > f.size) fail();
  return new DataView(await f.slice(start, start + length).arrayBuffer());
}
// Only read the ZIP directory, including ZIP64 offsets, without unpacking user files.
export async function dataset(file: File): Promise<Item[]> {
  if (!/\.zip$/i.test(file.name)) throw Error("请选择 ZIP 格式的数据集包。");
  if (file.size > 8 * 1024 ** 3) throw Error("数据集包不能超过 8.0 GB。");
  const size = Math.min(file.size, 65557),
    end = await read(file, file.size - size, size);
  let p = size - 22;
  while (
    p >= 0 &&
    (end.getUint32(p, true) !== 0x06054b50 ||
      p + 22 + end.getUint16(p + 20, true) !== size)
  )
    p--;
  if (p < 0 || end.getUint32(p + 4, true)) fail();
  let count = end.getUint16(p + 10, true),
    length = end.getUint32(p + 12, true),
    offset = end.getUint32(p + 16, true);
  if (count === 65535 || offset === 0xffffffff || length === 0xffffffff) {
    const locator = await read(file, file.size - size + p - 20, 20);
    if (locator.getUint32(0, true) !== 0x07064b50) fail();
    const wide = await read(file, Number(locator.getBigUint64(8, true)), 56);
    if (wide.getUint32(0, true) !== 0x06064b50) fail();
    count = Number(wide.getBigUint64(32, true));
    length = Number(wide.getBigUint64(40, true));
    offset = Number(wide.getBigUint64(48, true));
  }
  if (length > 64 * 1024 ** 2 || count > 200000)
    throw Error("目录过大，请分包演示（每包最多 20 万项，目录不超过 64 MB）。");
  const dir = await read(file, offset, length);
  const result: Item[] = [];
  const utf = new TextDecoder(),
    legacy = new TextDecoder("gb18030");
  for (let n = 0, i = 0; n < count; n++) {
    if (i + 46 > length || dir.getUint32(i, true) !== 0x02014b50) fail();
    const flags = dir.getUint16(i + 8, true),
      len = dir.getUint16(i + 28, true),
      bytes = dir.getUint32(i + 24, true);
    if (i + 46 + len > length) fail();
    const raw = new Uint8Array(dir.buffer, i + 46, len);
    let name = utf.decode(raw);
    if (!(flags & 2048) && name.includes("�")) name = legacy.decode(raw);
    if (isImage(name) && !/(^|\/)(__MACOSX\/|\._)/.test(name)) {
      result.push({
        name,
        key: "zip:" + dir.getUint32(i + 16, true) + ":" + bytes,
        error: flags & 1 ? "图片已加密" : !bytes ? "图片为空" : undefined,
      });
    }
    i += 46 + len + dir.getUint16(i + 30, true) + dir.getUint16(i + 32, true);
    if (i > length) fail();
  }
  if (!result.length)
    throw Error("压缩包中未找到 JPG、PNG、WEBP 或 BMP 图片。");
  return result;
}

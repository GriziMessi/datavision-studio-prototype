export const labels = [
  "triangular_sign",
  "triangular_sign_fallen",
  "circular_sign",
  "circular_sign_fallen",
  "rectangular_sign",
  "rectangular_sign_fallen",
];
export const user = "v1_demo02";
const series = [
  "演示航拍-框-2-1209-3（返工）",
  "样例区-A-检测-001",
  "样例区-B-检测-002",
  "样例区-B-检测-002",
];
// Keep the original numeric keys for saved links and sample data.
export const batches = Array.from({ length: 158 }, (_, index) => {
  const i = index + 2;
  const seg =
      (i >= 6 && i <= 8) ||
      (i >= 10 && i <= 137 && i % 2 === 0) ||
      i === 152 ||
      i === 154,
    num =
      i < 10
        ? [240, 100, 100, 0, 132, 120, 170, 168][index]
        : i >= 152
          ? 0
          : 60 + ((i * 17) % 250);
  const id =
    (0xabc02016 + index * 4099).toString(16).slice(-8) +
    "-da18-4100-ba46-" +
    (246808130000 + i);
  const name =
    series[index] ||
    (i < 15 || i % 3 ? "演示航拍" : "演示相机") +
      "-样本-" +
      (seg ? "分割" : "框") +
      "-" +
      (1 + (i % 4)) +
      "-" +
      (1210 - Math.floor(i / 10)) +
      "-" +
      ((i % 3) + 1);
  const done =
    i === 2
      ? 92
      : i < 10
        ? 0
        : i % 17 === 0
          ? num
          : Math.floor((num * (i % 11)) / 15);
  return {
    i,
    id,
    name,
    seg,
    type: seg ? "segmentation" : "detection",
    num,
    done,
    tags: num ? (i === 3 || i === 4 ? 26 : 6) : 0,
    stored: !!num && done === num,
  };
});
// Distribute synthetic batch totals so the catalog and reports agree.
for (const seg of [true, false]) {
  const group = batches.filter((b) => b.seg === seg);
  for (const key of ["num", "done"] as const) {
    const target = key === "num" ? (seg ? 6933 : 13508) : seg ? 2415 : 4457;
    const adjustable = group.filter(
      (b) => b.i >= 10 && b.num && !b.stored && b[key] > 0,
    );
    const total = adjustable.reduce((s, b) => s + b[key], 0);
    const need = target - group.reduce((s, b) => s + b[key], 0) + total;
    let running = 0;
    for (const b of adjustable) {
      const old = running;
      running += b[key];
      b[key] =
        Math.round((need * running) / total) - Math.round((need * old) / total);
    }
  }
}

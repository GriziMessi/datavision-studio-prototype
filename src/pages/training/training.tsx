import { h, Fragment, translate } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import {
  Boxes,
  ChevronDown,
  Cpu,
  Database,
  Images,
  Layers,
  RefreshCw,
  Upload,
} from "lucide-react";
import { Head, Btn } from "../../components/ui";
import { TrainingQueue, Pop } from "./trainingQueue";
import {
  datasets,
  refreshDatasets,
  day,
  fmt,
  profiles,
  inventory,
  mergeTags,
  weightError,
  inspect,
  inWindow,
  makeSnapshot,
  initialState,
  tick,
  enqueue,
  type TrainingState,
} from "../../models/trainingModel";
import "./training.css";

import { taskImage, fileName } from "../../models/annotation";
import { useResultNotice } from "../../components/resultActions";
import { readLocal, writeLocal } from "../../models/importModel";
let session =
  readLocal<TrainingState | null>("training", null) ?? initialState();
const defaultWeight = "部署默认权重";
function Samples({ index, close }: { index: number; close: () => void }) {
  const b = datasets[index];
  const [page, move] = useState(0),
    [large, zoom] = useState<number>();
  const total = Math.ceil(b.count / 8);
  function sample(n: number) {
    const task = b.rows[n].task;
    if (task) return <img style={{ width: "100%" }} src={taskImage(task)} />;
    const i = index + n,
      position = 14 + ((i * 23) % 54);
    return (
      <div
        className="scene"
        style={{ backgroundPosition: i * 19 + "% center" }}
      >
        <div
          className="road"
          style={{
            left: position + "%",
            transform: "rotate(" + ((i % 5) * 9 - 17) + "deg)",
          }}
        />
        <span style={{ left: position + "%", top: 20 + (i % 4) * 13 + "%" }}>
          {b.tags[n % b.tags.length]}
        </span>
      </div>
    );
  }
  return (
    <Pop title="批次样本" close={close} wide>
      <div className="between">
        <b>{b.name}</b>
        <small>
          可用 {b.count} 张 · {b.tags.length} 类
        </small>
      </div>
      <div className="grid4">
        {Array.from(
          { length: Math.min(b.count - 8 * page, 8) },
          (_, k) => 8 * page + k,
        ).map((n) => (
          <button className="stack" key={n} onClick={() => zoom(n)}>
            {sample(n)}
            <small>
              {b.rows[n].task
                ? fileName(b.rows[n].task!)
                : "sample_" + String(n + 1).padStart(3, "0") + ".jpg"}
            </small>
          </button>
        ))}
      </div>
      <div className="row right sm">
        <Btn disabled={!page} on={() => move(page - 1)}>
          上一页
        </Btn>
        {page + 1} / {total}
        <Btn disabled={page + 1 >= total} on={() => move(page + 1)}>
          下一页
        </Btn>
      </div>
      {large !== undefined && (
        <Pop
          title={
            b.rows[large].task
              ? fileName(b.rows[large].task!)
              : "sample_" + String(large + 1).padStart(3, "0") + ".jpg"
          }
          close={() => zoom(undefined)}
          wide
        >
          {sample(large)}
        </Pop>
      )}
    </Pop>
  );
}
function WeightUpload({
  close,
  apply,
}: {
  close: () => void;
  apply: (name: string, description: string) => void;
}) {
  const [file, choose] = useState<File>(),
    [description, describe] = useState(""),
    [drag, hover] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const error = weightError(file);
  function validate(f?: File) {
    choose(f);
  }
  return (
    <Pop title="上传权重" close={close}>
      <input
        hidden
        ref={input}
        aria-label="权重文件"
        type="file"
        accept=".pt"
        onChange={(e) => {
          validate(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        className={"stack tr-drop" + (drag ? " selected" : "")}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          hover(true);
        }}
        onDragLeave={() => hover(false)}
        onDrop={(e) => {
          e.preventDefault();
          hover(false);
          validate(e.dataTransfer.files[0]);
        }}
      >
        <Upload size={22} />
        <b>{file ? file.name : "把 .pt 文件拖到这里，或点击选择文件"}</b>
        <small>支持 YOLO11 / YOLO26 / YOLOv8 权重，≤ 512 MB</small>
      </button>
      <label className="stack">
        说明（可选）
        <input value={description} onChange={(e) => describe(e.target.value)} />
      </label>
      {error ? (
        <span role="alert" style={{ color: "var(--bad)" }}>
          {error}
        </span>
      ) : (
        <small>仅使用文件名和说明进行本地演示，不上传或执行权重文件。</small>
      )}
      <div className="row right">
        <Btn on={close}>取消</Btn>
        <Btn
          cls="primary"
          disabled={!file || !!error}
          on={() => file && apply(file.name, description.trim())}
        >
          上传并使用
        </Btn>
      </div>
    </Pop>
  );
}

export function Training() {
  const [datasets] = useState(refreshDatasets);
  const [q, edit] = useState(""),
    [limit, setLimit] = useState(30),
    [selected, setSelected] = useState<number[]>([]),
    [tags, setTags] = useState<string[]>([]);
  const [sample, preview] = useState<number>(),
    [profile, choose] = useState(1),
    [epochs, rounds] = useState("150");
  const [name, rename] = useState("dataset-" + day()),
    [auto, start] = useState(true),
    [weight, pick] = useState(defaultWeight);
  const [showUpload, upload] = useState(false),
    [showWeights, browse] = useState(false);
  const [state, draw] = useState(() => tick(session, Date.now())),
    [open, setOpen] = useState(inWindow());
  const { notify, message } = useResultNotice();
  const [checking, check] = useState(false),
    [busy, refresh] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const list = datasets.filter((b) =>
    (
      b.ref +
      " " +
      b.name +
      b.tags.join(" ") +
      " " +
      translate(b.ref + " " + b.name + b.tags.join(" "))
    )
      .toLowerCase()
      .includes(q.toLowerCase().trim()),
  );
  const all = list.length > 0 && list.every((b) => selected.includes(b.i));
  const options = inventory(selected);
  const audit = inspect(selected, tags);
  const stage = !selected.length ? 0 : !tags.length ? 1 : checking ? 2 : 3;
  const reason = !selected.length
    ? "先勾选至少一个批次"
    : !tags.length
      ? "先勾选至少一个标签"
      : checking
        ? "正在预检…"
        : !name.trim()
          ? "请填写快照名称"
          : state.snapshots.some((s) => s.name === name.trim())
            ? "请更换重复的快照名称"
            : !(Number.isSafeInteger(+epochs) && +epochs > 0)
              ? "请输入正整数轮数"
              : "";
  function commit(next: TrainingState, message?: string) {
    if (session !== next && !writeLocal("training", next))
      message = "本地空间不足，训练进度仅在当前页面保留";
    session = next;
    draw(next);
    if (message) notify(message);
  }
  function sync() {
    const now = Date.now();
    setOpen(inWindow(now));
    commit(tick(session, now));
  }
  useEffect(() => {
    sync();
    const timer = setInterval(sync, 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => refresh(false), 500);
    return () => clearTimeout(timer);
  }, [busy]);
  useEffect(() => {
    if (!tags.length) {
      check(false);
      return;
    }
    check(true);
    const timer = setTimeout(() => check(false), 300);
    return () => clearTimeout(timer);
  }, [selected, tags]);
  function update(ids: number[]) {
    setSelected(ids);
    setTags(mergeTags(ids, selected, tags));
  }
  function toggle(i: number) {
    update(
      selected.includes(i) ? selected.filter((j) => j !== i) : [...selected, i],
    );
  }
  function submit() {
    if (reason) return;
    const snap = makeSnapshot(
      state.snapshots.length + 1,
      name.trim(),
      selected,
      tags,
    );
    const next = { ...state, snapshots: [snap, ...state.snapshots] };
    commit(
      auto
        ? tick(
            enqueue(next, snap, { profile, weight, epochs: +epochs }),
            Date.now(),
          )
        : next,
      auto ? "已创建本地快照并提交训练作业。" : "已创建本地快照。",
    );
    rename("dataset-" + day() + "-" + (snap.id + 1));
    document
      .getElementById("trainingQueue")
      ?.scrollIntoView({ behavior: "smooth" });
  }
  const latest = state.snapshots[0];
  return (
    <>
      <Head
        title="模型训练"
        sub="用已通过质检的标注数据训练检测模型；示例数据和权重信息仅留在本地，训练与推理均为模拟。"
      >
        <small>
          训练时段 20:00–08:00　
          <b style={{ color: open ? "var(--ok)" : "var(--warn)" }}>
            {open ? "已开启" : "已关闭"}
          </b>
        </small>
        <Btn
          icon={RefreshCw}
          cls={busy ? "spin" : ""}
          on={() => {
            refresh(true);
            sync();
            notify("已刷新训练状态与队列。");
          }}
        >
          刷新
        </Btn>
      </Head>
      <div className="grid4 trk">
        {[Cpu, Database, Boxes, Layers].map((Icon, i) => (
          <article className="panel" key={i}>
            <div className="row">
              <Icon size={23} />
              {["训练服务", "训练库", "推理实例", "数据快照"][i]}
            </div>
            <strong
              style={{
                color: i < 2 ? "var(--ok)" : i === 2 ? "var(--warn)" : "",
              }}
            >
              {["运行中", "已连接", "未就绪", state.snapshots.length][i]}
            </strong>
            <small>
              {
                [
                  "本地模拟服务",
                  "image_demo_v1",
                  "演示环境未加载推理权重",
                  latest?.name || "—",
                ][i]
              }
            </small>
          </article>
        ))}
      </div>
      <div className="row guide">
        {["选数据", "选标签", "预检", "配训练"].map((x, i) => (
          <span
            key={i}
            className={
              "chip " + (stage === i ? "blue" : stage > i ? "tr-done" : "")
            }
          >
            <em>{stage > i ? "✓" : i + 1}</em>
            {x}
          </span>
        ))}
      </div>
      <section className="card wizard">
        <div className="between">
          <h2>① 选数据</h2>
          <small>只列出已入库的批次（{datasets.length} 个）</small>
        </div>
        <div className="row">
          <input
            type="search"
            value={q}
            onChange={(e) => {
              edit(e.target.value);
              setLimit(30);
              listRef.current?.scrollTo(0, 0);
            }}
            placeholder="搜索批次名称或标签"
          />
          <button
            disabled={!list.length}
            onClick={() =>
              update(
                all
                  ? selected.filter((i) => !list.some((b) => b.i === i))
                  : [...new Set([...selected, ...list.map((b) => b.i)])],
              )
            }
          >
            {all ? "取消全选" : "全选当前结果"}
          </button>
          <small>
            已选 {selected.length} · 匹配 {list.length}　（显示{" "}
            {Math.min(list.length, limit)}）
          </small>
        </div>
        <div className="trainList" ref={listRef}>
          {list.slice(0, limit).map((b) => (
            <div
              key={b.i}
              className={selected.includes(b.i) ? "selected" : ""}
              onClick={(e) => {
                if (!(e.target as Element).closest("button,label,input"))
                  toggle(b.i);
              }}
            >
              <div className="row">
                <label className="row">
                  <input
                    type="checkbox"
                    checked={selected.includes(b.i)}
                    onChange={() => toggle(b.i)}
                  />
                  {b.name}
                </label>
                <small className="right">
                  可用 <b>{b.count}</b> 张 · {b.tags.length} 类 · 已用于{" "}
                  {
                    state.snapshots.filter((x) => x.ids.includes(b.batch))
                      .length
                  }{" "}
                  个快照
                </small>
                <Btn icon={Images} size={23} on={() => preview(b.i)}>
                  看样本
                </Btn>
              </div>
              {b.tags.slice(0, 3).map((x, j) => (
                <small key={x}>
                  {x} {fmt(b.instances[j])}
                </small>
              ))}
              {b.tags.length > 3 && <small>+{b.tags.length - 3}</small>}
            </div>
          ))}
          {!list.length && <p className="choose">没有匹配的批次</p>}
        </div>
        {list.length > limit && (
          <button onClick={() => setLimit(limit + 30)}>
            加载更多（剩余 {list.length - limit}）
          </button>
        )}
      </section>
      <section className="card">
        <div className="between">
          <h2>② 选标签</h2>顺序即 class_id；实例数来自已复核标注
        </div>
        {!options.size ? (
          <div className="choose">先在上一步勾选至少一个批次。</div>
        ) : (
          <>
            <div className="stack tr-tags">
              {Array.from(options, ([x, count]) => (
                <label
                  key={x}
                  className={"row " + (tags.includes(x) ? "selected" : "")}
                >
                  <input
                    type="checkbox"
                    checked={tags.includes(x)}
                    onChange={() =>
                      setTags(
                        tags.includes(x)
                          ? tags.filter((t) => t !== x)
                          : Array.from(options.keys()).filter(
                              (t) => t === x || tags.includes(t),
                            ),
                      )
                    }
                  />
                  <code>{tags.includes(x) ? tags.indexOf(x) : "—"}</code>
                  <b>{x}</b>
                  <small className="right">
                    {fmt(count)} 个实例 · 出现在{" "}
                    {
                      selected.filter((i) => datasets[i].tags.includes(x))
                        .length
                    }{" "}
                    / {selected.length} 个批次
                  </small>
                  <span className={count < 300 ? "tr-warn" : "tr-ok"}>
                    {count < 300 ? "偏少" : "充足"}
                  </span>
                </label>
              ))}
            </div>
            <small>
              ⓘ 实例数 &lt; 300 的类训练价值有限；&lt; 50
              的类门禁只告警、不拦截。
            </small>
          </>
        )}
      </section>
      <section className="card">
        <div className="between">
          <h2>③ 预检</h2>不落盘、不下载原图；与真实构建同一套切分
        </div>
        {stage < 3 ? (
          <div className="choose">
            {stage === 2 ? "正在预检…" : "勾选批次与标签后自动预检。"}
          </div>
        ) : (
          <>
            <div className="row">
              <span className="tr-ok">预检通过</span>
              {selected.length} 个批次 · {tags.length} 类 ·{" "}
              {fmt(audit.instances)} 个实例
            </div>
            <div className="grid4 mini">
              {["可用图片", "train", "val", "test"].map((x, i) => (
                <div key={x}>
                  {x}
                  <strong>{fmt([audit.usable, ...audit.split][i])}</strong>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section className="card column tr-config">
        <div className="between">
          <h2>④ 配训练并提交</h2>提交后后台建快照，进度可离开页面
        </div>
        <label className="stack">
          快照名称
          <input
            value={name}
            maxLength={100}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <div className="stack">
          模型
          <div className="row">
            {["YOLO11", "YOLO26", "YOLOv8"].map((x, i) => (
              <button
                className={"tr-model row" + (!i ? " selected" : "")}
                key={x}
                onClick={() => {
                  if (i) {
                    notify(
                      i === 1
                        ? "YOLO26 尚未安装，当前可用模型为 YOLO11。"
                        : "YOLOv8 权重尚未下载，当前可用模型为 YOLO11。",
                    );
                    return;
                  }
                  pick("yolo11m.pt");
                  notify("已选择 YOLO11，部署可用规格为 M。");
                }}
              >
                {x}
                <span className={!i ? "tr-ok" : "tr-warn"}>
                  {["可用", "未安装", "未下载"][i]}
                </span>
              </button>
            ))}
          </div>
          <div className="row">
            {Array.from("NSMLX", (x) => (
              <button
                key={x}
                className={"tr-size" + (x === "M" ? " selected" : "")}
                disabled={x !== "M"}
                onClick={() => {
                  pick("yolo11m.pt");
                  notify("已选择 YOLO11 M 的起始权重。");
                }}
              >
                {x}
              </button>
            ))}
          </div>
        </div>
        <div className="stack">
          起始权重
          <div className="row">
            <button
              className="row tr-weight"
              aria-expanded={showWeights}
              onClick={() => browse(!showWeights)}
            >
              <small>起始权重</small>
              <span className="ell">{weight}</span>
              <ChevronDown size={16} className="right" />
            </button>
            <button className="row tr-upload" onClick={() => upload(true)}>
              <Upload size={17} />
              上传权重
            </button>
          </div>
          {showWeights && (
            <div className="stack tr-weights">
              {Array.from(
                new Set([
                  defaultWeight,
                  "yolo11m.pt",
                  ...state.uploads.map((w) => w.name),
                ]),
              ).map((x) => (
                <button
                  key={x}
                  className={"row " + (weight === x ? "selected" : "")}
                  onClick={() => {
                    pick(x);
                    browse(false);
                  }}
                >
                  {x}
                  <small>
                    {state.uploads.find((w) => w.name === x)?.description}
                  </small>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="stack">
          训练档位
          <div className="row">
            {profiles.map((p, i) => (
              <button
                key={p.name}
                className={
                  "tr-profile stack" + (profile === i ? " selected" : "")
                }
                onClick={() => {
                  choose(i);
                  rounds(String(p.epochs));
                }}
              >
                <b>{p.name}</b>
                <small>
                  {p.base} · {p.size}px · {p.epochs} epoch
                </small>
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <label className="row">
            最多轮数
            <input
              style={{ width: 140 }}
              value={epochs}
              type="number"
              min="1"
              onChange={(e) => rounds(e.target.value)}
            />
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => start(e.target.checked)}
            />
            快照就绪后自动开始训练
          </label>
        </div>
        {!open && auto && (
          <div className="tr-block">
            当前不在训练时段 20:00–08:00；提交后会排队。
          </div>
        )}
        <small className="ell">
          YOLO11 M · {weight} · {profiles[profile].size}px · {epochs || "—"}{" "}
          epoch
        </small>
        <div className="row">
          <Btn disabled={!!reason} cls="primary" on={submit}>
            {!auto ? "仅建快照" : open ? "建快照并训练" : "建快照并排队"}
          </Btn>
          <small style={{ color: "var(--warn)" }}>{reason}</small>
        </div>
      </section>
      <TrainingQueue open={open} state={state} commit={commit} />
      {sample !== undefined && (
        <Samples index={sample} close={() => preview(undefined)} />
      )}
      {showUpload && (
        <WeightUpload
          close={() => upload(false)}
          apply={(filename, description) => {
            commit(
              {
                ...state,
                uploads: [
                  { name: filename, description },
                  ...state.uploads.filter((w) => w.name !== filename),
                ],
              },
              "已选用本地模拟权重。",
            );
            pick(filename);
            upload(false);
            browse(false);
          }}
        />
      )}
      {message}
    </>
  );
}

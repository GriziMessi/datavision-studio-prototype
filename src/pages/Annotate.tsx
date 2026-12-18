import { getRows } from "../models/importModel";
/// <reference types="vite/client" />
import { h, Fragment, useEnglish } from "../i18n";
import {
  useContext,
  useState,
  useEffect,
  useRef,
  type PointerEvent,
} from "react";
import {
  CloudDownload,
  Save,
  ShieldCheck,
  SkipForward,
  RefreshCw,
  MousePointer2,
  Square,
  Pentagon,
  Undo2,
  Redo2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize,
  Image as Picture,
} from "lucide-react";
import { ctx, Head, Btn, Seg } from "../components/ui";
import { getTrash, isStored } from "../models/catalogStore";
import {
  data,
  base,
  colors,
  key,
  taskImage,
  batchLabels,
  sync,
  saveTasks,
  fileName,
  type Task,
  type Mark,
  type Point,
} from "../models/annotation";
import "./annotation.css";
const clamp = (x: number, max: number) => Math.max(0, Math.min(x, max));
function rect([x, y]: Point, [u, v]: Point): Point[] {
  return [
    [x, y],
    [u, y],
    [u, v],
    [x, v],
  ];
}
function sprite(r: Task) {
  return {
    backgroundImage: 'url("' + taskImage(r, false) + '")',
    backgroundSize: "100% 100%",
  };
}
function valid(m: Mark) {
  const p = m.points;
  return (
    Math.abs(
      p.reduce((s, [x, y], i) => {
        let [a, b] = p[(i + 1) % p.length];
        return s + x * b - y * a;
      }, 0),
    ) > 24
  );
}
export function Annotate() {
  const { id } = useContext(ctx);
  return <Editor key={id} batch={id} />;
}
function Editor({ batch }: { batch: number }) {
  const en = useEnglish(),
    t = (zh: string, eng: string) => (en ? eng : zh);
  const [tasks, setTasks] = useState(data),
    [pos, setPos] = useState(0),
    [tab, setTab] = useState(0);
  const [tool, setTool] = useState(1),
    [label, setLabel] = useState(0),
    [sel, select] = useState(-1);
  const [poly, polygon] = useState<Point[]>([]),
    [cursor, hover] = useState<Point>(),
    [zoom, scale] = useState(1);
  const [preview, show] = useState<Mark>(),
    [note, tell] = useState(""),
    [ask, confirmSkip] = useState(false);
  useEffect(() => {
    tell("");
  }, [en]);
  const timer = useRef<number>(),
    stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    start: Point;
    index: number;
    corner: number;
    original?: Mark;
  }>();
  const history = useRef(
    new Map<number, { past: Mark[][]; future: Mark[][] }>(),
  );
  const hidden = new Set(getTrash().map((b) => b.i));
  const scoped = tasks
    .map((_, i) => i)
    .filter(
      (i) =>
        (batch === -1 || tasks[i].batch === batch) &&
        !hidden.has(tasks[i].batch) &&
        (tasks[i].status !== 0 || !isStored(tasks[i].batch)),
    );
  scoped.sort(
    (a, b) => Number(!!tasks[b].returned) - Number(!!tasks[a].returned),
  );
  const ids = (status: number) =>
    scoped.filter((i) => tasks[i].status === status);
  const list = ids(tab),
    index = list[pos],
    task = tasks[index],
    marks = task?.marks || [];
  const batches = getRows();
  const info = batches.find((b) => b.i === (task?.batch ?? batch));
  const labels = batchLabels(info);
  const name = fileName;
  const statuses = [
    t("待处理", "Pending"),
    t("已提交", "Submitted"),
    t("已跳过", "Skipped"),
  ];
  const log = history.current.get(index) ?? { past: [], future: [] };
  function toast(msg: string) {
    tell(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(""), 2600);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    document
      .querySelector(".aq-list .focus")
      ?.scrollIntoView({ block: "nearest" });
  }, [index]);
  function persist(next: Task[], msg = "") {
    setTasks(next);
    try {
      if (!saveTasks(next)) throw Error();
      if (msg) toast(msg);
    } catch {
      toast(t("仅保留在当前页面", "Session only"));
    }
  }
  function reset() {
    drag.current = undefined;
    show(undefined);
    polygon([]);
    hover(undefined);
    select(-1);
    confirmSkip(false);
  }
  function jump(i: number, status = tab) {
    reset();
    setPos(i);
    setTab(status);
    scale(1);
    setTool(1);
    setLabel(0);
  }
  function claim() {
    const blocked = getTrash().map((b) => b.i);
    const next = tasks.slice();
    for (const b of batches) {
      if (
        (batch !== -1 && batch !== b.i) ||
        blocked.includes(b.i) ||
        isStored(b.i)
      )
        continue;
      const available =
        b.num -
        (base.get(b.i) ?? 0) -
        tasks.filter((r) => r.batch === b.i).length;
      if (available <= 0) continue;
      const claimed = new Set(
        tasks.filter((t) => t.batch === b.i).map((t) => t.asset),
      );
      const assets = Array.from(b.assets).filter(([k]) => !claimed.has(k));
      for (let i = 0; i < Math.min(15, available); i++)
        next.push({
          batch: b.i,
          frame: next.length,
          status: 0,
          marks: [],
          asset: assets[i]?.[0],
          view: assets[i]?.[1].view ?? (b.original.view || 2),
          tags: (assets[i]?.[1].tags ?? b.original.tags).join(", "),
          version: 0,
          dirty: false,
        });
      break;
    }
    if (next.length === tasks.length)
      return toast(
        t(
          "暂无可领取图片，请切换批次",
          "No images available. Try another batch.",
        ),
      );
    if (tab || !task) jump(ids(0).length, 0);
    persist(next, t("已领取", "Claimed") + " " + (next.length - tasks.length));
  }
  function ready() {
    if (!task || tab) {
      toast(t("请先选择待处理图片", "Select a pending image first"));
      return false;
    }
    return true;
  }
  function update(patch: Partial<Task>, msg = "") {
    persist(
      tasks.map((r, i) => (i === index ? { ...r, dirty: true, ...patch } : r)),
      msg,
    );
  }
  function edit(next: Mark[], active = -1) {
    log.past.push(marks);
    if (log.past.length > 50) log.past.shift();
    log.future = [];
    history.current.set(index, log);
    update({ marks: next });
    reset();
    select(active);
  }
  function undo(redo = false) {
    if (!ready()) return;
    if (poly.length) {
      polygon(poly.slice(0, -1));
      return;
    }
    const prev = (redo ? log.future : log.past).pop();
    if (!prev) return toast(t("暂无操作记录", "No more changes"));
    (redo ? log.past : log.future).push(marks);
    reset();
    update({ marks: prev });
  }
  function remove() {
    if (ready()) {
      if (sel < 0)
        return toast(t("请先选中标注", "Select an annotation first"));
      edit(marks.filter((_, i) => i !== sel));
    }
  }
  function save() {
    if (ready()) {
      if (poly.length)
        return toast(t("请先闭合多边形", "Close the polygon first"));
      update(
        { dirty: false, version: task.version + 1 },
        t("草稿已保存", "Draft saved"),
      );
    }
  }
  function finish(status: number) {
    if (!ready()) return;
    if (task.returned && status === 2)
      return toast(
        t("退回图片请修改后再次提交", "Resubmit returned images after editing"),
      );
    if (poly.length) return toast(t("请先完成绘制", "Finish drawing first"));
    if (status === 1 && !task.view)
      return toast(t("请选择视角", "Choose a viewpoint"));
    if (status === 1 && !marks.length)
      return toast(
        t("请标注目标或选择跳过", "Draw a shape or skip this image"),
      );
    if (status === 2 && marks.length && !ask) {
      confirmSkip(true);
      return;
    }
    if (isStored(task.batch) || getTrash().some((b) => b.i === task.batch))
      return toast(
        t("批次已入库或已移除，请切换批次", "Batch archived or removed"),
      );
    update(
      {
        status,
        dirty: false,
        approved: false,
        returned: false,
        submitted: Date.now(),
      },
      status === 1
        ? t("已提交，可到复核页查看", "Submitted to Review")
        : statuses[status],
    );
    jump(Math.max(0, Math.min(pos, list.length - 2)));
  }
  function back() {
    if (task.approved || isStored(task.batch))
      return toast(t("已通过复核，不能撤回", "Already approved"));
    update({ status: 0 }, t("已返回队列", "Returned to queue"));
    jump(
      scoped
        .slice(0, scoped.indexOf(index))
        .filter((i) => tasks[i].status === 0).length,
      0,
    );
  }
  function move(delta: number) {
    if (pos + delta < 0 || pos + delta >= list.length)
      return toast(t("没有更多图片", "No more images"));
    jump(pos + delta);
  }
  function choose(i: number) {
    reset();
    setTool(i);
  }
  function close() {
    const m = { points: poly, label, box: false };
    if (poly.length < 3 || !valid(m))
      return toast(
        t("至少需要三个不共线的点", "Place three non-collinear points"),
      );
    edit([...marks, m], marks.length);
    setTool(0);
  }
  function point(e: PointerEvent): Point {
    const bounds = stage.current!.getBoundingClientRect();
    return [
      clamp(((e.clientX - bounds.left) * 544) / bounds.width, 544),
      clamp(((e.clientY - bounds.top) * 302) / bounds.height, 302),
    ];
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    if (tab || e.button !== 0) return;
    const start = point(e),
      el = e.target as SVGElement;
    if (tool === 2) {
      if (
        poly.length >= 3 &&
        Math.hypot(start[0] - poly[0][0], start[1] - poly[0][1]) < 9
      )
        return close();
      if (e.detail > 1) return;
      polygon([...poly, start]);
      return;
    }
    const i = tool === 0 ? Number(el.dataset.index ?? -1) : -1;
    select(i);
    if (tool === 0 && i < 0) return;
    if (i >= 0) setLabel(marks[i].label);
    drag.current = {
      start,
      index: i,
      corner: Number(el.dataset.corner ?? -1),
      original: marks[i],
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function track(e: PointerEvent): Mark | undefined {
    let d = drag.current;
    if (!d) return;
    const p = point(e),
      m = d.original;
    if (!m) return { points: rect(d.start, p), box: true, label };
    const pts = m.points;
    if (d.corner >= 0)
      return {
        ...m,
        points: m.box
          ? rect(pts[(d.corner + 2) % 4], p)
          : pts.map((v, i) => (i === d.corner ? p : v)),
      };
    const diff = (k: number, max: number) =>
      Math.max(
        -Math.min(...pts.map((v) => v[k])),
        Math.min(max - Math.max(...pts.map((v) => v[k])), p[k] - d.start[k]),
      );
    return {
      ...m,
      points: pts.map(([x, y]) => [x + diff(0, 544), y + diff(1, 302)]),
    };
  }
  function up(e: PointerEvent) {
    const m = track(e),
      i = drag.current?.index;
    drag.current = undefined;
    show(undefined);
    if (!m || !valid(m) || i === undefined) return;
    if (i < 0) edit([...marks, m], marks.length);
    else if (JSON.stringify(m) !== JSON.stringify(marks[i]))
      edit(
        marks.map((x, k) => (i === k ? m : x)),
        i,
      );
    setTool(0);
  }
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.isComposing
      )
        return;
      const k = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (k === "escape") reset();
      else if (e.repeat && (k === "s" || k === "enter")) return;
      else if (ask) return;
      else if (mod && k === "s") save();
      else if (mod && k === "enter") finish(1);
      else if (mod && k === "z") undo(e.shiftKey);
      else if (mod || e.altKey) return;
      else if (k === "s") finish(2);
      else if (k === "delete") remove();
      else if (k === "arrowleft") move(-1);
      else if (k === "arrowright") move(1);
      else if (k === "enter" && poly.length) close();
      else if (["1", "2", "3"].includes(k)) choose(+k - 1);
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });
  const claimBtn = (
    <Btn icon={CloudDownload} on={claim}>
      {t("领取 15 张", "Claim 15 images")}
    </Btn>
  );
  const buttons = [
    MousePointer2,
    Square,
    Pentagon,
    Undo2,
    Redo2,
    Trash2,
    ZoomOut,
    ZoomIn,
    Maximize,
  ];
  const tools = en
    ? [
        "Select",
        "Box",
        "Polygon",
        "Undo",
        "Redo",
        "Delete",
        "Zoom out",
        "Zoom in",
        "Fit",
      ]
    : [
        "选择",
        "矩形框",
        "多边形",
        "撤销",
        "重做",
        "删除",
        "缩小",
        "放大",
        "适应画布",
      ];
  function action(i: number) {
    if (i >= 6) {
      scale(
        i === 8
          ? 1
          : Math.max(0.5, Math.min(3, zoom + (i === 7 ? 0.25 : -0.25))),
      );
      return;
    }
    if (tab)
      return toast(t("先将图片退回队列再编辑", "Return to queue to edit"));
    if (i < 3) choose(i);
    else if (i === 5) remove();
    else undo(i === 4);
  }
  const shapes =
    preview && drag.current?.index === -1 ? [...marks, preview] : marks;
  return (
    <>
      <Head
        title="标注工作区"
        sub={t(
          "选择标签后绘制目标，提交后前往复核页审核。",
          "Draw objects and submit them to Review.",
        )}
      >
        <Btn icon={Save} on={save}>
          保存草稿
        </Btn>
        <Btn cls="primary" icon={ShieldCheck} on={() => finish(1)}>
          提交审阅
        </Btn>
        <Btn icon={SkipForward} on={() => finish(2)}>
          跳过（无目标）
        </Btn>
      </Head>
      <div className="row progress">
        <div className="bar" style={{ flex: 1 }}>
          <i
            style={{
              width:
                (1 - ids(0).length / (scoped.length || 1)) *
                  (scoped.length ? 100 : 0) +
                "%",
            }}
          />
        </div>
        {statuses.map((x, i) => (
          <span key={x}>
            {x} <b>{ids(i).length}</b>
          </span>
        ))}
        <span className="chip green">
          {task?.dirty ? t("编辑中", "Editing") : t("本地模式", "Local")}
        </span>
      </div>
      {note && (
        <div role="status" className="aq-toast">
          {note}
        </div>
      )}
      <div className="anno aq">
        <aside className="panel aq-side">
          <div className="between">
            <h3>
              {t("任务队列", "Queue")} · {list.length}
            </h3>
            <Btn
              icon={RefreshCw}
              title="刷新"
              on={() => {
                try {
                  const stored = localStorage.getItem(key);
                  if (stored && stored !== JSON.stringify(data)) {
                    sync(JSON.parse(stored));
                    history.current.clear();
                    jump(0);
                  }
                } catch {}
                setTasks(data.slice());
                toast(t("队列已刷新", "Queue refreshed"));
              }}
            />
          </div>
          <Seg list={statuses} index={tab} set={(i) => jump(0, i)} />
          <section className="aq-list">
            {!list.length && <p>{t("暂无图片", "No images")}</p>}
            {list.map((j, i) => (
              <button
                key={j}
                className={i === pos ? "focus" : ""}
                onClick={() => jump(i)}
              >
                <i style={sprite(tasks[j])} />
                <span>
                  {name(tasks[j])}
                  <small>
                    {tasks[j].returned
                      ? t("已退回", "Returned")
                      : tasks[j].approved
                        ? t("已通过", "Approved")
                        : tasks[j].dirty
                          ? t("编辑中", "Editing")
                          : tasks[j].version
                            ? "v" + tasks[j].version
                            : statuses[tab]}{" "}
                    · {tasks[j].marks.length} {t("个目标", "objects")}
                  </small>
                </span>
              </button>
            ))}
          </section>
          <div style={{ padding: 10 }}>{claimBtn}</div>
        </aside>
        <div className="panel aq-center">
          {!task ? (
            <div className="aq-empty">
              <Picture size={42} />
              <h3>{t("当前队列为空", "This queue is empty")}</h3>
              <small>
                {t(
                  "在左侧任务队列领取图片",
                  "Claim images in the queue on the left",
                )}
              </small>
            </div>
          ) : (
            <>
              <div className="aq-tools">
                {buttons.map((Icon, i) => (
                  <button
                    key={i}
                    title={tools[i]}
                    aria-label={tools[i]}
                    className={tool === i ? "chosen" : ""}
                    onClick={() => action(i)}
                  >
                    <Icon size={16} />
                    {i < 3 && tools[i]}
                  </button>
                ))}
                <small>{zoom * 100}%</small>
              </div>
              <div className="aq-space">
                <div
                  className="aq-image"
                  ref={stage}
                  style={{ ...sprite(task), width: zoom * 100 + "%" }}
                >
                  <svg
                    viewBox="0 0 544 302"
                    style={{ cursor: tool === 0 ? "default" : "crosshair" }}
                    onPointerDown={down}
                    onPointerMove={(e) => {
                      if (tool === 2) hover(point(e));
                      if (drag.current) show(track(e));
                    }}
                    onPointerUp={up}
                    onPointerCancel={reset}
                    onDoubleClick={() => {
                      if (tool === 2) close();
                    }}
                  >
                    {shapes.map((item, i) => {
                      const m =
                          preview && drag.current?.index === i ? preview : item,
                        p = m.points,
                        c = colors[m.label % colors.length],
                        x = clamp(Math.min(...p.map((a) => a[0])), 400),
                        y = Math.max(16, Math.min(...p.map((a) => a[1])));
                      return (
                        <g key={i}>
                          <polygon
                            data-index={i}
                            points={p.join(" ")}
                            stroke={c}
                            strokeWidth={2}
                            fill={c}
                            fillOpacity={sel === i ? 0.22 : 0.09}
                          />
                          <g pointerEvents="none">
                            <rect
                              x={x}
                              y={y - 16}
                              width={142}
                              height={16}
                              fill={c}
                            />
                            <text
                              x={x + 4}
                              y={y - 4}
                              fontSize={10}
                              fill="#101929"
                            >
                              {i + 1} · {labels[m.label]}
                            </text>
                          </g>
                          {sel === i &&
                            p.map(([x, y], j) => (
                              <circle
                                key={j}
                                data-index={i}
                                data-corner={j}
                                cx={x}
                                cy={y}
                                r={4}
                                stroke={c}
                                fill="white"
                                style={{ cursor: "move" }}
                              />
                            ))}
                        </g>
                      );
                    })}
                    {poly.length > 0 && (
                      <g>
                        <polyline
                          points={[...poly, cursor || poly[0]].join(" ")}
                          stroke={colors[label % colors.length]}
                          strokeWidth={2}
                          fill="none"
                        />
                        {poly.map(([x, y], i) => (
                          <circle
                            key={i}
                            cx={x}
                            cy={y}
                            r={i ? 3 : 5}
                            fill={colors[label % colors.length]}
                            stroke="white"
                          />
                        ))}
                      </g>
                    )}
                  </svg>
                </div>
              </div>
              <div className="aq-guide">
                {tab ? (
                  <Btn cls="sm" on={back}>
                    {t("退回队列重新标注", "Return to queue")}
                  </Btn>
                ) : tool === 2 ? (
                  <>
                    {t(
                      "逐点点击，点首点或按 Enter 闭合",
                      "Place vertices, then click the first or press Enter",
                    )}{" "}
                    <Btn cls="sm" on={close}>
                      {t("闭合", "Finish")}
                    </Btn>
                    <Btn cls="sm" on={reset}>
                      取消
                    </Btn>
                  </>
                ) : tool === 1 ? (
                  t(
                    "拖动绘制矩形框 · Esc 取消",
                    "Drag to draw a box · Esc cancels",
                  )
                ) : (
                  t(
                    "拖动标注或节点进行调整 · Del 删除",
                    "Drag a shape or vertex to adjust · Del deletes",
                  )
                )}
              </div>
              <div className="between aq-nav">
                <Btn icon={ChevronLeft} cls="sm" on={() => move(-1)}>
                  上一张
                </Btn>
                {pos + 1} / {list.length}
                <Btn icon={ChevronRight} cls="sm" on={() => move(1)}>
                  下一张
                </Btn>
              </div>
            </>
          )}
        </div>
        <aside className="panel inspector">
          <section>
            <h3>当前图片</h3>
            <div className="between">
              {task ? name(task) : "—"}
              <b>v{task?.version || 0}</b>
            </div>
            {info?.name || "—"}
          </section>
          <section>
            <h3>批次标签</h3>
            {labels.map((x, i) => (
              <button
                className={"aq-label " + (i === label ? "chosen" : "")}
                key={x}
                onClick={() => {
                  if (!ready()) return;
                  setLabel(i);
                  if (sel >= 0 && marks[sel].label !== i)
                    edit(
                      marks.map((m, k) => (sel === k ? { ...m, label: i } : m)),
                      sel,
                    );
                }}
              >
                <i style={{ background: colors[i % colors.length] }} />
                {x}
              </button>
            ))}
            <small>
              {t(
                "选中目标后点击标签可改标",
                "Select an object to change its label",
              )}
            </small>
          </section>
          <section>
            <h3>标注清单 · {marks.length}</h3>
            {!marks.length && <small>暂无标注</small>}
            {marks.map((m, i) => (
              <button
                className={"aq-label " + (sel === i ? "chosen" : "")}
                key={i}
                onClick={() => {
                  choose(0);
                  select(i);
                  setLabel(m.label);
                }}
              >
                {i + 1}. {labels[m.label]} · {tools[m.box ? 1 : 2]}
              </button>
            ))}
          </section>
          {task && (
            <section>
              <h3>图片属性</h3>视角
              {tab ? (
                <span>{["未配置", "无人机", "摄像头", "手机"][task.view]}</span>
              ) : (
                <Seg
                  list={["未配置", "无人机", "摄像头", "手机"]}
                  index={task.view}
                  set={(i) => update({ view: i })}
                />
              )}
              图片标签
              <input
                readOnly={!!tab}
                placeholder="例如：车辆,人员"
                value={task.tags}
                onChange={(e) => update({ tags: e.target.value })}
              />
            </section>
          )}
          <section>
            <h3>快捷键</h3>1 / 2 / 3　切换工具
            <br />← / →　上一张 / 下一张
            <br />
            Ctrl + Z / Ctrl + Shift + Z　撤销 / 重做
            <br />
            Ctrl + S　保存草稿
            <br />
            Ctrl + ↵　提交审阅
            <br />
            S　跳过
          </section>
        </aside>
      </div>
      {ask && (
        <div className="aq-mask">
          <div className="panel stack">
            <h3>
              {t("图片已有标注，仍要跳过吗？", "Skip this annotated image?")}
            </h3>
            <small>
              {t(
                "标注会保留，可在已跳过中找回。",
                "Annotations are kept in Skipped.",
              )}
            </small>
            <div className="row">
              <Btn on={() => confirmSkip(false)}>取消</Btn>
              <Btn cls="primary" on={() => finish(2)}>
                跳过
              </Btn>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

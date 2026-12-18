import { getRows } from "../models/importModel";
import {
  colors,
  base,
  data as queue,
  saveTasks,
  views,
  taskImage,
  seedTags,
  batchLabels,
  fileName,
  type Task,
} from "../models/annotation";
import { h, Fragment, useEnglish } from "../i18n";
import { useRef, useState, useEffect, useContext } from "react";
import { getTrash, isStored, markStored } from "../models/catalogStore";
import {
  download,
  paginate,
  ResultDialog,
  useResultNotice,
} from "../components/resultActions";
import { reviewArchive } from "../utils/reviewArchive";
import {
  Check,
  RefreshCw,
  Undo2,
  PackageCheck,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import { ctx, Head, Btn, Select, Find } from "../components/ui";
function Scene({ i, labels }: { i: number; labels: string[] }) {
  return (
    <div className="scene" style={{ backgroundPosition: i * 19 + "% center" }}>
      <div
        className="road"
        style={{
          left: 12 + ((i * 23) % 60) + "%",
          transform: "rotate(" + ((i % 3) * 8 - 7) + "deg)",
        }}
      />
      <span
        style={{
          left: 12 + ((i * 23) % 60) + "%",
          top: (i % 3) * 12 + 20 + "%",
        }}
      >
        {labels[i < 76 ? 2 : 4]}
      </span>
    </div>
  );
}
export function Review() {
  const { id } = useContext(ctx);
  const en = useEnglish();
  const row =
    getRows().find((b) => b.i === id && b.done) ??
    getRows().find((b) => b.done);
  return row ? (
    <ReviewGrid key={row.i} id={row.i} />
  ) : (
    <div className="panel">
      {en ? "No reviewable images" : "当前没有待复核图片"}
    </div>
  );
}
const day = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
function ReviewGrid({ id }: { id: number }) {
  const removed = getTrash().some((row) => row.i === id);
  const [stored, setStored] = useState(() => isStored(id));
  const [confirming, confirmStore] = useState(false);
  const { notify, message } = useResultNotice();
  const [, render] = useState(0);
  const submitted = queue
    .filter((r) => r.batch === id && (r.status === 1 || r.returned))
    .sort((a, b) => (b.submitted || 0) - (a.submitted || 0));
  const original = base.get(id) ?? 0;
  const returned = submitted.filter((r) => r.returned).length;
  let b = getRows().find((batch) => batch.i === id)!,
    labels = batchLabels(b),
    n = original + submitted.length,
    [fold, toggle] = useState(false),
    [status, setStatus] = useState(0),
    [q, search] = useState(""),
    [filters, change] = useState([0, 0, 0, 0, 0]),
    [asc, direction] = useState(true),
    [start, from] = useState(""),
    [end, to] = useState(""),
    [p, page] = useState(0),
    [ids, check] = useState<number[]>([]),
    [view, preview] = useState<number | null>(null);
  let data = [
    ...submitted.map((r, i) => ({
      i,
      task: r as Task | undefined,
      approved: !!r.approved,
      viewpoint: views[r.view],
      name: fileName(r),
      date: day(new Date(r.submitted || Date.now())),
      tags: r.marks.map((m) => m.label),
    })),
    ...Array.from({ length: original }, (_, i) => ({
      task: undefined as Task | undefined,
      i: i + submitted.length,
      viewpoint: "无人机",
      approved: true,
      name: 1183 - i + ".png",
      date:
        "2026-12-" +
        Math.max(1, 11 - Math.floor(i / 20))
          .toString()
          .padStart(2, "0"),
      tags: seedTags(b, i),
    })),
  ];
  const state = (x: (typeof data)[number]) =>
    x.task?.returned ? 4 : x.approved ? (stored ? 3 : 2) : 1;
  const eligible = (rows: typeof data) => rows.filter((x) => state(x) === 1);
  function decide(rows: typeof data, ok: boolean) {
    const chosen = eligible(rows).map((x) => x.task!);
    if (!chosen.length || removed || stored) return;
    saveTasks(
      queue.map((r) =>
        chosen.includes(r)
          ? { ...r, status: ok ? 1 : 0, approved: ok, returned: !ok }
          : r,
      ),
    );
    render((x) => x + 1);
    reset();
    setStatus(0);
    notify(ok ? "已通过" : "已退回");
  }
  const byView = views
    .slice(1)
    .map((v) => data.filter((x) => x.viewpoint === v).length);
  let sort = filters[4],
    filtered = data
      .filter(
        (x) =>
          (!status || state(x) === status) &&
          (!filters[1] || x.viewpoint === views[filters[1]]) &&
          (!filters[2] || !!x.task) &&
          x.name.includes(q.trim()) &&
          (!filters[3] || x.tags.includes(filters[3] - 1)) &&
          (!start || start <= x.date) &&
          (!end || end >= x.date),
      )
      .sort((a, b) =>
        sort === 1
          ? a.name.localeCompare(b.name)
          : sort === 2
            ? a.date.localeCompare(b.date)
            : sort === 3
              ? a.tags.length - b.tags.length
              : sort === 5
                ? state(a) - state(b)
                : a.i - b.i,
      );
  if (!asc) filtered.reverse();
  const { count: total, pages, list } = paginate(filtered, p, 15);
  const all = list.length > 0 && list.every((x) => ids.includes(x.i)),
    counts = labels.map((_, j) =>
      data.reduce((sum, x) => sum + x.tags.filter((v) => v === j).length, 0),
    );
  function reset() {
    page(0);
    check([]);
  }
  function move(x: number) {
    page(x);
    check([]);
  }
  function range(days: number) {
    let now = new Date();
    to(day(now));
    now.setDate(now.getDate() - days + 1);
    from(day(now));
    reset();
  }
  const pending = eligible(data).length;
  const selected = eligible(list.filter((x) => ids.includes(x.i)));
  const missing = data.filter((row) => !row.viewpoint).length;
  function storeBatch() {
    confirmStore(false);
    if (!n || pending || returned || missing || stored || removed) return;
    saveTasks(
      queue.map((r) =>
        r.batch === id && r.approved ? { ...r, archived: true } : r,
      ),
    );
    if (!isStored(id)) markStored(id);
    if (!isStored(id)) return notify("当前批次不可入库，请重新选择批次。");
    setStored(true);
    setStatus(status === 2 ? 3 : status);
    reset();
    notify("整批入库完成，共 " + n + " 张图片，可导出 " + b.type + " 数据集。");
  }
  async function exportBatch() {
    if (!stored || !n || removed) return;
    try {
      download("dataset.zip", await reviewArchive(b, data, labels));
      notify("已生成 " + b.type + " 演示数据包，共 " + n + " 张示意图片。");
    } catch {
      notify("生成数据包失败，请重试。");
    }
  }
  return (
    <>
      <Head
        title="批量复核"
        sub="按批次实时复核：通过/退回后立即更新，每页 15 张；全部决定并补齐视角后才能整批入库，入库后才能导出。"
      >
        <Btn
          disabled={removed || stored || !pending}
          on={() => decide(data, true)}
          icon={Check}
          cls="green"
        >
          通过全部待复核
        </Btn>
        <Btn
          disabled={removed || stored || !pending}
          on={() => decide(data, false)}
          icon={Undo2}
          cls="bad"
        >
          退回全部待复核
        </Btn>
        <Btn
          icon={PackageCheck}
          cls="green"
          on={() => confirmStore(true)}
          disabled={
            removed || stored || !n || !!pending || !!returned || !!missing
          }
          title={
            removed
              ? "批次已移入回收站"
              : stored
                ? "当前批次已入库"
                : !n
                  ? "暂无可入库图片"
                  : pending || returned
                    ? "请先完成复核"
                    : missing
                      ? "请先补齐图片视角"
                      : ""
          }
        >
          {stored ? "已入库" : "整批入库"}
        </Btn>
        <Btn
          icon={Download}
          disabled={removed || !stored || !n}
          cls="primary"
          on={exportBatch}
          title={
            removed
              ? "批次已移入回收站"
              : stored
                ? "下载模拟数据集 ZIP"
                : "整批入库后可导出"
          }
        >
          导出 {b.type}
        </Btn>
      </Head>
      {removed && (
        <div className="notice" role="status">
          当前批次已移入回收站，请切换批次或恢复后再操作。
        </div>
      )}
      <div className="card scope">
        <div className="between">
          <div>
            <small className="eyebrow">复核范围</small>
            <h2>{b.name}</h2>
            <div className="row">
              <span className="chip blue">{b.type}</span>
              <span className="chip">标签 {labels.length} 类</span>
              <span className="chip green">
                已决定 {n - pending - returned} / {n}
              </span>
              {stored && <span className="chip green">已入库 {n} 张</span>}
              <button onClick={() => toggle(!fold)}>
                {fold ? "展开" : "收起"}分布
              </button>
            </div>
          </div>
          <div className="grid4 mini">
            {["图片", "标注框", "待复核", "已通过 / 入库"].map((x, i) => (
              <div key={x}>
                {x}
                <strong
                  style={{
                    color: i === 2 ? "var(--warn)" : i === 3 ? "var(--ok)" : "",
                  }}
                >
                  {
                    [
                      n,
                      counts.reduce((a, c) => a + c, 0),
                      pending,
                      n - pending - returned,
                    ][i]
                  }
                </strong>
              </div>
            ))}
          </div>
        </div>
        {!fold && (
          <div className="dist">
            <div className="row">
              标签　
              {labels.map((x, i) => (
                <span
                  className="chip"
                  style={{ opacity: counts[i] ? 1 : 0.55 }}
                  key={x}
                >
                  {x} {counts[i]}
                </span>
              ))}
              其中 {counts.filter((c) => !c).length} 个标签本批次暂未使用
            </div>
            <div className="row">
              来源　<span className="chip">普通图片 {n}</span>　视角　
              {byView.map((c, i) =>
                c ? (
                  <span className="chip" key={i}>
                    {views[i + 1]} {c}
                  </span>
                ) : null,
              )}
            </div>
          </div>
        )}
      </div>
      <div className="panel rf">
        <div className="row">
          状态　
          {["全部", "待复核", "已通过", "已入库", "已退回"].map((x, i) => {
            let count = i ? data.filter((x) => state(x) === i).length : n;
            return (
              <button
                disabled={!count}
                className={"chip " + (i === status ? "blue" : "")}
                key={i}
                onClick={() => {
                  setStatus(i);
                  reset();
                }}
              >
                {x} {count}
              </button>
            );
          })}
          <span className="right">
            筛选后 <b>{total}</b> / 共 {n} 张
          </span>
        </div>
        <div className="row">
          <Find
            value={q}
            placeholder="搜索文件名（支持部分匹配）"
            width={208}
            set={(s) => {
              search(s);
              reset();
            }}
          />
          {["来源", "视角", "标注员", "标签"].map((x, i) => (
            <label className="row" key={i}>
              {x}
              <Select
                width={i === 3 ? 190 : 119}
                items={[
                  "全部",
                  ...[
                    ["普通图片（" + n + "）"],
                    byView.map((c, i) => views[i + 1] + " (" + c + ")"),
                    ["v1_demo02"],
                    labels.map((x, i) => x + "（" + counts[i] + "）"),
                  ][i],
                ]}
                index={filters[i]}
                set={(v) => {
                  change(filters.map((f, j) => (i === j ? v : f)));
                  reset();
                }}
              />
            </label>
          ))}
        </div>
        <div className="row">
          时间　
          <input
            type="date"
            value={start}
            onChange={(e) => {
              from(e.target.value);
              reset();
            }}
          />
          至
          <input
            type="date"
            value={end}
            onChange={(e) => {
              to(e.target.value);
              reset();
            }}
          />
          {[1, 7, 30].map((d) => (
            <button key={d} className="chip" onClick={() => range(d)}>
              {d === 1 ? "今天" : "近 " + d + " 天"}
            </button>
          ))}
          <div className="row right">
            排序
            <Select
              items={[
                "默认顺序",
                "文件名",
                "创建时间",
                "标注数量",
                "标注员",
                "状态",
              ]}
              index={sort}
              width={119}
              set={(v) => {
                change([...filters.slice(0, 4), v]);
                reset();
              }}
            />
            <Btn
              cls="sm"
              on={() => {
                direction(!asc);
                reset();
              }}
              icon={asc ? ArrowUp : ArrowDown}
            />
            {!sort && "默认顺序（按进入复核的先后）"}
          </div>
        </div>
      </div>
      <div className="panel row tools sm">
        <input
          type="checkbox"
          checked={all}
          onChange={() => check(all ? [] : list.map((x) => x.i))}
        />
        <b>全选本页</b>
        <small>
          已选 <b>{ids.length}</b> · 本页待复核 <b>{eligible(list).length}</b> ·
          第 {p + 1} / {pages} 页（{total} 张）
        </small>
        <div className="right row">
          <Btn
            disabled={removed || stored || !selected.length}
            on={() => decide(selected, true)}
            icon={Check}
            cls="green"
          >
            通过选中
          </Btn>
          <Btn
            disabled={removed || stored || !selected.length}
            on={() => decide(selected, false)}
            icon={Undo2}
            cls="bad"
          >
            退回选中
          </Btn>
          　<Btn disabled={!p} on={() => move(p - 1)} icon={ChevronLeft} />
          <Btn
            disabled={p + 1 >= pages}
            on={() => move(p + 1)}
            icon={ChevronRight}
          />
          <Btn
            icon={RefreshCw}
            title="刷新"
            on={() => {
              reset();
              render((x) => x + 1);
              notify("刷新数据");
            }}
          />
        </div>
      </div>
      <section className="review">
        {list.map(({ name, i, tags, date, task, approved, viewpoint }, j) => (
          <article key={i} className="panel">
            <button
              className="photo"
              title="点击查看大图"
              onClick={() => preview(i)}
            >
              {task ? (
                <img
                  style={{ width: "100%", display: "block" }}
                  src={taskImage(task)}
                />
              ) : (
                <Scene labels={labels} i={i - submitted.length} />
              )}
              <code>{String(j + 1).padStart(2, "0")}</code>
              <b style={{ background: approved ? "" : "#d97706" }}>
                {task?.returned
                  ? "已退回"
                  : !approved
                    ? "待复核"
                    : stored
                      ? "已入库"
                      : "已通过"}
              </b>
            </button>
            <input
              type="checkbox"
              checked={ids.includes(i)}
              onChange={() =>
                check(
                  ids.includes(i) ? ids.filter((x) => x !== i) : [...ids, i],
                )
              }
            />
            <div className="stack">
              <b>{name}</b>
              {task?.tags && <small>{task.tags}</small>}
              {date.slice(5)}{" "}
              {task
                ? new Date(task.submitted || Date.now())
                    .toTimeString()
                    .slice(0, 5)
                : "17:59"}{" "}
              · 普通图片 · {viewpoint}
              <br />
              {task ? "v1_demo02" : "未知标注员"} · {tags.length} 个标注
              <small>{tags.map((t) => labels[t]).join("　")}</small>
            </div>
            <footer className="row sm">
              <Btn
                disabled={removed || approved || task?.returned}
                on={() => decide([data[i]], false)}
              >
                退回
              </Btn>
              <Btn
                disabled={removed || approved || task?.returned}
                on={() => decide([data[i]], true)}
              >
                {task?.returned
                  ? "已退回"
                  : !approved
                    ? "通过"
                    : stored
                      ? "已入库"
                      : "已通过"}
              </Btn>
            </footer>
          </article>
        ))}
      </section>
      <div className="between sm">
        共 {total} 张，每页 15 张
        <div className="row">
          <Btn disabled={!p} on={() => move(p - 1)}>
            上一页
          </Btn>
          {Array.from(
            { length: Math.min(5, pages) },
            (_, i) => i + Math.max(0, Math.min(pages - 5, p - 2)),
          ).map((i) => (
            <Btn key={i} cls={p === i ? "primary" : ""} on={() => move(i)}>
              {i + 1}
            </Btn>
          ))}
          <Btn disabled={p >= pages - 1} on={() => move(p + 1)}>
            下一页
          </Btn>
        </div>
      </div>
      {message}
      {confirming && (
        <ResultDialog title="确认整批入库？" close={() => confirmStore(false)}>
          <div className="storeSummary">
            <b>{b.name}</b>
            <div className="between">
              <span>复核范围</span>
              {n} 张图片
            </div>
            <div className="between">
              <span>已通过</span>
              {n - pending - returned} 张
            </div>
            <div className="between">
              <span>缺少视角</span>
              {missing} 张
            </div>
            <div className="between">
              <span>导出格式</span>
              {b.type}
            </div>
          </div>
          <p>
            将复核范围内的全部 {n}{" "}
            张图片入库，包含其他分页及未被筛选显示的图片。入库后可导出数据集。
          </p>
          <div className="row right">
            <Btn on={() => confirmStore(false)}>取消</Btn>
            <Btn cls="primary" icon={PackageCheck} on={storeBatch}>
              确认入库
            </Btn>
          </div>
        </ResultDialog>
      )}
      {view !== null && (
        <Viewer
          labels={labels}
          row={data[view]}
          seed={view - submitted.length}
          close={() => preview(null)}
        />
      )}
    </>
  );
}

function Viewer({
  labels,
  row,
  seed,
  close,
}: {
  labels: string[];
  row: { task?: Task; name: string; tags: number[]; viewpoint: string };
  seed: number;
  close: () => void;
}) {
  const en = useEnglish(),
    box = useRef<HTMLDialogElement>(null),
    stage = useRef<HTMLDivElement>(null);
  const [visible, toggle] = useState(true),
    [fold, setFold] = useState(false);
  const [pan, set] = useState({ z: 1, x: 0, y: 0 }),
    drag = useRef<{ x: number; y: number }>();
  const { task, name, tags, viewpoint } = row;
  function limit(z: number, x: number, y: number) {
    const e = stage.current!,
      w = (e.clientWidth * (z - 1)) / 2,
      h = (e.clientHeight * (z - 1)) / 2;
    return {
      z,
      x: Math.max(-w, Math.min(w, x)),
      y: Math.max(-h, Math.min(h, y)),
    };
  }
  useEffect(() => {
    const d = box.current!,
      el = stage.current!;
    d.showModal();
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      set((old) => {
        const z = Math.min(
          6,
          Math.max(1, old.z + (e.deltaY < 0 ? 0.25 : -0.25)),
        );
        const adjust = (a: number, c: number) => c - ((c - a) * z) / old.z;
        return limit(
          z,
          adjust(old.x, e.clientX - r.left - r.width / 2),
          adjust(old.y, e.clientY - r.top - r.height / 2),
        );
      });
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      d.close();
    };
  }, []);
  return (
    <dialog
      ref={box}
      className="review-viewer"
      aria-label={name}
      onCancel={close}
      onClick={(e) => {
        if (e.target === box.current) close();
      }}
      onKeyDown={(e) => {
        if (
          e.key.toLowerCase() === "h" &&
          !e.repeat &&
          !e.ctrlKey &&
          !e.metaKey
        )
          toggle((v) => !v);
      }}
    >
      <header>
        <strong>{name}</strong>
        <span>{Math.round(pan.z * 100)}%</span>
        <button onClick={() => toggle(!visible)}>
          {visible
            ? en
              ? "Hide annotations"
              : "隐藏标注"
            : en
              ? "Show annotations"
              : "显示标注"}
        </button>
        <button aria-label="关闭" onClick={close}>
          <X size={16} />
        </button>
      </header>
      <div className="rv-body">
        <div
          className="rv-stage"
          ref={stage}
          style={{ cursor: pan.z > 1 ? "grab" : "default" }}
          onPointerDown={(e) => {
            if (pan.z > 1) {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
            }
          }}
          onPointerMove={(e) => {
            if (drag.current)
              set(
                limit(
                  pan.z,
                  e.clientX - drag.current.x,
                  e.clientY - drag.current.y,
                ),
              );
          }}
          onLostPointerCapture={() => (drag.current = undefined)}
        >
          <div
            className="rv-layer"
            style={{
              transform:
                "translate(" +
                pan.x +
                "px," +
                pan.y +
                "px) scale(" +
                pan.z +
                ")",
            }}
          >
            {task ? (
              <img alt={name} src={taskImage(task, visible)} />
            ) : (
              <div className="rv-sample">
                <Scene labels={labels} i={seed} />
                {visible &&
                  tags.map((tag, j) => (
                    <i
                      key={j}
                      style={{
                        left: 12 + ((seed * 23) % 60) + j * 5 + "%",
                        top: (seed % 3) * 12 + 20 + j * 8 + "%",
                        borderColor: colors[tag % colors.length],
                        background: colors[tag % colors.length] + "30",
                      }}
                    />
                  ))}
              </div>
            )}
          </div>
        </div>
        <aside className={fold ? "folded" : ""}>
          <div>
            {!fold && <span>批次标签 · {labels.length}</span>}
            <button onClick={() => setFold(!fold)}>
              {fold ? "展开" : "收起"}
            </button>
          </div>
          {!fold &&
            labels.map((l, i) => (
              <p key={l}>
                <i style={{ background: colors[i % colors.length] }} />
                {l}
              </p>
            ))}
        </aside>
      </div>
      <footer>
        {viewpoint} · {tags.length} 个标注
      </footer>
    </dialog>
  );
}

import {h,Fragment} from "../i18n";
import { useState, useEffect, useContext } from "react";
import { getTrash, isStored, markStored } from "../models/catalogStore";
import { download, ResultDialog, useResultNotice } from "../components/resultActions";
import { reviewArchive } from "../utils/reviewArchive";
import {
  CloudDownload,
  Save,
  ShieldCheck,
  SkipForward,
  CircleCheck,
  ListChecks,
  Check,
  Undo2,
  PackageCheck,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import {
  ctx,
  Head,
  Btn,
  Refresh,
  Empty,
  Viewpoint,
  Select,
  Find,
  batches,
  labels,
} from "../components/ui";
export function Annotate() {
  let [note, set] = useState(true);
  function empty() {
    set(true);
    setTimeout(() => set(false), 3500);
  }
  return (
    <>
      <Head
        area="新版平台 · 人工精标"
        title="标注工作区"
        sub="按批次领取 15 张为一组，逐图完成全量标注并提交人工审阅；队列里的图片只属于当前账号。"
      >
        <Btn icon={CloudDownload} on={empty}>
          领取 15 张
        </Btn>
        <Btn disabled icon={Save} title="当前没有可保存的标注">
          保存草稿
        </Btn>
        <Btn
          disabled
          cls="primary"
          icon={ShieldCheck}
          title="当前没有可提交的图片"
        >
          提交审阅
        </Btn>
        <Btn disabled icon={SkipForward} title="当前没有可跳过的图片">
          跳过（无目标）
        </Btn>
      </Head>
      <div className="row progress">
        <div className="bar" style={{ flex: 1 }} />
        <span>
          本次已提交 <b>0</b> 张 · 队列剩余 <b>0</b> 张
        </span>
        <span className="chip green">● 已同步</span>
      </div>
      {note && (
        <div className="row toast">
          <CircleCheck size={23} />
          当前没有可领取的未标注图片
        </div>
      )}
      <div className="anno">
        <aside className="panel">
          <div className="between">
            <div>
              <h3>待处理队列</h3>
              <small>0 张 · 第 0 张</small>
            </div>
            <Refresh text="" cls="sm" />
          </div>
          <Empty
            icon={ListChecks}
            title="队列为空"
            sub="点击「领取 15 张」开始。"
          />
          <div style={{ padding: 8 }}>
            <Btn cls="sm" icon={CloudDownload} on={empty}>
              再领取 15 张
            </Btn>
          </div>
        </aside>
        <div className="panel">
          <Empty
            icon={ListChecks}
            title="当前没有待标注图片"
            sub="队列已清空，可以联系导入员补充数据，或稍后再领取。"
          >
            <Btn cls="primary" icon={CloudDownload} on={empty}>
              领取 15 张
            </Btn>
          </Empty>
        </div>
        <aside className="panel inspector">
          <section>
            <h3>当前图片</h3>
            <div className="stack">
              {["文件名", "批次", "来源", "版本"].map((x, i) => (
                <div key={i} className="between">
                  {x}
                  <span>{i === 3 ? "v0" : "—"}</span>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h3>批次标签</h3>
            <div>
              <span className="chip">
                <span style={{ color: "#a78bfa" }}>●</span> object
              </span>
            </div>
            <small>选中标注后切换标签会立即改标；新画的框使用当前标签。</small>
          </section>
          <section>
            <h3>标注清单</h3>
            <small>暂无标注。无目标的图片应直接提交审阅。</small>
          </section>
          <section>
            <h3>
              图片属性 <span className="chip green">已同步</span>
            </h3>
            <Viewpoint anno />
            <label className="stack">
              图片标签　逗号分隔，可多选
              <input placeholder="例如：车辆,人员" />
            </label>
          </section>
          <section>
            <h3>快捷键</h3>
            {[
              "1 2 3　切换工具",
              "← →　上一张 / 下一张",
              "Del　删除选中标注",
              "Ctrl + Z　撤销 · Ctrl + Shift + Z 重做",
              "Ctrl + S　保存草稿",
              "Ctrl + ↵　提交审阅",
              "S　跳过（无目标）",
              "Esc　取消当前绘制",
            ].map((x) => (
              <div key={x}>
                <kbd>{x.split("　")[0]}</kbd> {x.split("　")[1]}
              </div>
            ))}
          </section>
        </aside>
      </div>
    </>
  );
}
function Scene({ i }: { i: number }) {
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
  return <ReviewGrid key={id} id={id} />;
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
  let b = batches[id],
    n = b.done,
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
  let data = Array.from({ length: n }, (_, i) => ({
    i,
    viewpoint: "无人机",
    approved: true,
    name: 1183 - i + ".png",
    date:
      "2026-12-" +
      Math.max(1, 11 - Math.floor(i / 20))
        .toString()
        .padStart(2, "0"),
    tags:
      n === 92
        ? [
            ...(i < 76 ? [2] : []),
            ...(i >= 70 ? [4] : []),
            ...(i % 12 === 0 ? [3] : []),
            ...(i % 8 === 4 ? [5] : []),
          ]
        : [2 + (i % 4), ...(i % 5 ? [2] : [])].filter(
            (x, j, a) => a.indexOf(x) === j,
          ),
  }));
  let sort = filters[4],
    filtered = data
      .filter(
        (x) =>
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
              : a.i - b.i,
      );
  if (!asc) filtered.reverse();
  let total = filtered.length,
    pages = Math.max(1, Math.ceil(total / 15)),
    list = filtered.slice(p * 15, p * 15 + 15),
    all = list.length > 0 && list.every((x) => ids.includes(x.i)),
    counts = labels.map(
      (_, j) => data.filter((x) => x.tags.includes(j)).length,
    );
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") preview(null);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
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
  const pending = data.filter((row) => !row.approved).length;
  const missing = data.filter((row) => !row.viewpoint).length;
  function storeBatch() {
    confirmStore(false);
    if (!n || pending || missing || stored || removed) return;
    markStored(id);
    if (!isStored(id)) return notify("当前批次不可入库，请重新选择批次。");
    setStored(true);
    setStatus(status === 2 ? 3 : status);
    reset();
    notify("整批入库完成，共 " + n + " 张图片，可导出 " + b.type + " 数据集。");
  }
  function exportBatch() {
    if (!stored || !n || removed) return;
    try {
      download("dataset.zip", reviewArchive(b, data, labels));
      notify("已生成 " + b.type + " 演示数据包，共 " + n + " 张示意图片。");
    } catch {
      notify("生成数据包失败，请重试。");
    }
  }
  return (
    <>
      <Head
        area="管理员 · 复核与导出"
        title="批量复核"
        sub="按批次实时复核：通过/退回后立即更新，每页 15 张；全部决定并补齐视角后才能整批入库，入库后才能导出。"
      >
        <Btn disabled title="当前批次没有待复核图片" icon={Check} cls="green">
          通过全部待复核
        </Btn>
        <Btn disabled title="当前批次没有待复核图片" icon={Undo2} cls="bad">
          退回全部待复核
        </Btn>
        <Btn
          icon={PackageCheck}
          cls="green"
          on={() => confirmStore(true)}
          disabled={removed || stored || !n || !!pending || !!missing}
          title={
            removed
              ? "批次已移入回收站"
              : stored
                ? "当前批次已入库"
                : !n
                  ? "暂无可入库图片"
                  : pending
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
              <span className="chip">标签 6 类</span>
              <span className="chip green">
                已决定 {n - pending} / {n}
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
                      n - pending,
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
              <span className="chip">无人机 {n}</span>
            </div>
          </div>
        )}
      </div>
      <div className="panel rf">
        <div className="row">
          状态　
          {["全部", "待复核", "已通过", "已入库", "已退回"].map((x, i) => {
            let count = !i || i === (stored ? 3 : 2) ? n : 0;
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
                    ["无人机（" + n + "）"],
                    [],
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
          已选 <b>{ids.length}</b> · 本页待复核 <b>0</b> · 第 {p + 1} / {pages}{" "}
          页（{total} 张）
        </small>
        <div className="right row">
          <Btn disabled title="没有选中的待复核图片" icon={Check} cls="green">
            通过选中
          </Btn>
          <Btn disabled title="没有选中的待复核图片" icon={Undo2} cls="bad">
            退回选中
          </Btn>
          　<Btn disabled={!p} on={() => move(p - 1)} icon={ChevronLeft} />
          <Btn
            disabled={p + 1 >= pages}
            on={() => move(p + 1)}
            icon={ChevronRight}
          />
          <Refresh />
        </div>
      </div>
      <section className="review">
        {list.map(({ name, i, tags, date }, j) => (
          <article key={i} className="panel">
            <button
              className="photo"
              title="点击查看大图"
              onClick={() => preview(i)}
            >
              <Scene i={i} />
              <code>{String(j + 1).padStart(2, "0")}</code>
              <b>{stored ? "已入库" : "已通过"}</b>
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
              {date.slice(5)} 17:59 · 普通图片 · 无人机
              <br />
              未知标注员 · {tags.length} 个标注
              <small>{tags.map((t) => labels[t]).join("　")}</small>
            </div>
            <footer className="row sm">
              <Btn disabled title="仅待复核图片可退回">
                退回
              </Btn>
              <Btn disabled title={stored ? "图片已入库" : "图片已通过复核"}>
                {stored ? "已入库" : "已通过"}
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
              {n - pending} 张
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
        <div
          role="dialog"
          aria-label="模拟图片预览"
          className="lightbox"
          onClick={() => preview(null)}
        >
          <Scene i={view} />
          <button aria-label="关闭">
            <X />
          </button>
        </div>
      )}
    </>
  );
}

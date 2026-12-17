import {h,Fragment,translate} from "../../i18n";
import { Detail, RecyclePrompt, CatalogCreate } from "./catalogPanels";
import {
  type CatalogRow,
  createRow,
  getCatalog,
  moveToTrash,
  createdAt,
} from "../../models/catalogStore";
import { useState, useContext, useEffect } from "react";
import {
  Trash2,
  RefreshCw,
  Plus,
  ListChecks,
  Square,
  Pentagon,
} from "lucide-react";
import { ctx, Btn, Head, Find, Select, user, N } from "../../components/ui";
export function TrashLink() {
  const { go } = useContext(ctx);
  return (
    <Btn icon={Trash2} on={() => go(5)}>
      回收站
    </Btn>
  );
}
export function Intro({
  i,
  title,
  sub,
  children,
}: {
  i?: number;
  title: string;
  sub: string;
  children?: N;
}) {
  return (
    <div className="between intro">
      <div>
        <h2 className="row">
          {i && <span className="blue">{i}</span>}
          {title}
        </h2>
        <p className="hint">{sub}</p>
      </div>
      <div className="row sm">{children}</div>
    </div>
  );
}
const colors = ["#577089", "#2563eb", "#16a34a", "#f59e0b"];
export function Catalog() {
  let { go } = useContext(ctx),
    [q, search] = useState(""),
    [kind, type] = useState(1),
    [filters, change] = useState([0, 0, 0, 0]),
    [p, page] = useState(0);

  const [batches, setRows] = useState(getCatalog),
    [detail, show] = useState<CatalogRow>(),
    [creating, create] = useState(false),
    [moving, ask] = useState<CatalogRow[]>([]);
  const [ids, setIds] = useState<number[]>([]),
    [notice, setNotice] = useState<{ text: string }>(),
    [busy, refreshing] = useState(false);
  const notify = (text: string) => setNotice({ text });
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(undefined), 3000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    if (busy) {
      const timer = setTimeout(() => refreshing(false), 550);
      return () => clearTimeout(timer);
    }
  }, [busy]);
  let [state, content, , sort] = filters;
  let groups = [
    batches,
    batches.filter((b) => !b.seg),
    batches.filter((b) => b.seg),
    batches.filter((b) => !b.num),
  ];
  let match = groups[kind]
    .filter(
      (b) =>
        (b.name + b.id+" "+translate(b.name + b.id)).toLowerCase().includes(q.trim().toLowerCase()) &&
        (!state || b.stored === (state === 2)) &&
        (!content || !!b.num === (content === 1)),
    )
    .sort((a, b) =>
      sort === 1
        ? b.num - a.num
        : sort === 2
          ? b.done / (b.num || 1) - a.done / (a.num || 1)
          : sort === 3
            ? a.name.localeCompare(b.name, "zh")
            : 0,
    );

  const count = match.length,
    last = Math.max(0, Math.ceil(count / 50) - 1),
    current = Math.min(p, last);
  const list = match.slice(current * 50, current * 50 + 50);
  function check(i?: number) {
    const values = i === undefined ? list.map((b) => b.i) : [i];
    const selected = values.filter((n) => ids.includes(n)).length;
    const checked = selected > 0 && selected === values.length;
    return (
      <input
        aria-label={
          i === undefined
            ? "全选当前页"
            : "选择批次 " + list.find((b) => b.i === i)?.name
        }
        type="checkbox"
        disabled={!values.length}
        checked={checked}
        ref={(el) => {
          if (el) el.indeterminate = !!selected && !checked;
        }}
        onChange={() =>
          setIds(
            checked
              ? ids.filter((n) => !values.includes(n))
              : Array.from(new Set([...ids, ...values])),
          )
        }
      />
    );
  }
  function accept() {
    const moved = moveToTrash(moving.map((b) => b.i));
    setRows(getCatalog());
    show(undefined);
    ask([]);
    setIds([]);
    page(0);
    notify("已移入回收站 " + moved + " 个批次");
  }
  function finish(name: string, seg: boolean, tags: string[]) {
    const b = createRow(name, seg, tags);
    setRows(getCatalog());
    choose(seg ? 2 : 1);
    create(false);
    show(b);
  }
  function choose(i: number) {
    type(i === 3 ? 0 : i);
    setIds([]);
    page(0);
    change([0, i === 3 ? 2 : 0, 0, 0]);
    search("");
  }
  return (
    <>
      <Head
        area="新版平台 · 数据资产"
        title="批次中心"
        sub="按检测与分割分类浏览批次，查看素材规模、标注进度和状态；选定批次后进入导入或复核。"
      >
        <Btn
          icon={RefreshCw}
          cls={busy ? "spin" : ""}
          on={() => {
            refreshing(true);
            setRows(getCatalog());
            notify("批次列表已刷新");
          }}
        >
          刷新
        </Btn>
        <TrashLink />
        <Btn icon={Plus} cls="primary" on={() => create(true)}>
          新建批次
        </Btn>
      </Head>
      <div className="grid4 kpis">
        {["全部批次", "检测批次", "分割批次", "空批次"].map((x, i) => (
          <button
            key={i}
            onClick={() => choose(i)}
            className={
              "panel " +
              ((content === 2 ? i === 3 : kind === i) ? "selected" : "")
            }
            style={{ "--stripe": colors[i] } as React.CSSProperties}
          >
            <span className="dot">{x}</span>
            <strong>
              {groups[i].length}
              <small>个</small>
            </strong>
            <span className="between">
              <span>
                {i === 3 ? "检测" : "素材"}{" "}
                <b>
                  {groups[i]
                    .reduce((n, b) => n + (i === 3 ? +!b.seg : b.num), 0)
                    .toLocaleString()}
                </b>
              </span>
              <span>
                {i === 3 ? "分割" : "已标注"}{" "}
                {groups[i]
                  .reduce((n, b) => n + (i === 3 ? +b.seg : b.done), 0)
                  .toLocaleString()}
              </span>
            </span>
          </button>
        ))}
      </div>
      <section className="panel catalog">
        <div className="between">
          <div className="seg" role="tablist" aria-label="批次类型">
            {[ListChecks, Square, Pentagon].map((Icon, i) => (
              <button
                key={i}
                role="tab"
                aria-selected={kind === i}
                className={kind === i ? "active" : ""}
                onClick={() => choose(i)}
              >
                <Icon size={12} />
                {["全部", "检测", "分割"][i]}
                <b>{groups[i].length}</b>
              </button>
            ))}
          </div>
          <small>
            <b>类型由批次创建时锁定：</b>检测导出 bbox；分割导出 polygon /
            掩膜。
          </small>
        </div>
        <div className="filters row">
          <Find
            value={q}
            set={(s) => {
              search(s);
              setIds([]);
              page(0);
            }}
          />
          {[
            ["全部状态", "进行中", "已入库"],
            ["全部内容", "有素材", "空批次"],
            ["全部创建人", user + "（" + batches.length + "）"],
            ["最近创建", "素材最多", "标注进度", "名称 A–Z"],
          ].map((items, i) => (
            <Select
              key={i}
              items={items}
              width={i === 2 ? 143 : 110}
              index={filters[i]}
              set={(v) => {
                setIds([]);
                change(filters.map((f, j) => (i === j ? v : f)));
                page(0);
              }}
            />
          ))}
          <small className="right">
            匹配 <b>{count}</b> 个批次
          </small>
        </div>
        {!!ids.length && (
          <div className="row sm pickRows">
            <span>
              已选 <strong>{ids.length}</strong> 个批次
            </span>
            <Btn
              icon={Trash2}
              cls="bad"
              on={() => ask(batches.filter((b) => ids.includes(b.i)))}
            >
              移入回收站
            </Btn>
            <Btn on={() => setIds([])}>取消选择</Btn>
          </div>
        )}
        <table>
          <thead>
            <tr>
              <th style={{ width: 35 }}>{check()}</th>
              {["批次", "类型", "素材 / 标注进度", "状态", "创建人 / 时间"].map(
                (x) => (
                  <th key={x}>{x}</th>
                ),
              )}
              <th style={{ width: 166, textAlign: "right" }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {list.map((b) => {
              let rate = ((100 * b.done) / (b.num || 1)).toFixed(1);
              return (
                <tr
                  key={b.i}
                  className={ids.includes(b.i) ? "chosen" : ""}
                  onClick={() => show(b)}
                >
                  <td onClick={(e) => e.stopPropagation()}>{check(b.i)}</td>
                  <td>
                    <button
                      className="ell"
                      title={b.name}
                      onClick={(e) => {
                        e.stopPropagation();
                        show(b);
                      }}
                    >
                      {b.name}
                    </button>
                    <div className="row tags">
                      <code>{b.id.slice(0, 8)}</code>
                      {b.names.slice(0, 2).map((x) => (
                        <span className="ell" key={x}>
                          {x}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <b className={"chip " + (b.seg ? "green" : "blue")}>
                      {b.seg ? <Pentagon size={12} /> : <Square size={12} />}
                      {b.seg ? "分割" : "检测"}
                    </b>
                  </td>
                  <td>
                    <div className="between">
                      <b>{b.num} 张</b>
                      {b.done ? b.done + " 已标" : b.num ? "未开始" : "空批次"}
                    </div>
                    <div className="bar">
                      <i style={{ width: rate + "%" }} />
                    </div>
                    <small>
                      标注率 {rate}% · {b.tags} 个标签
                    </small>
                  </td>
                  <td>
                    <span
                      className={
                        "chip " +
                        (b.num ? (b.stored ? "green" : "blue") : "amber")
                      }
                    >
                      ● {b.num ? (b.stored ? "已入库" : "进行中") : "空批次"}
                    </span>
                  </td>
                  <td>
                    {user}
                    <br />
                    <small>{createdAt(b)}</small>
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="row">
                      <Btn on={() => go(0, b.i)}>导入</Btn>
                      {!!b.done && <Btn on={() => go(3, b.i)}>复核</Btn>}
                      <Btn
                        icon={Trash2}
                        title="移入回收站"
                        size={12}
                        cls="bad"
                        on={() => ask([b])}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
            {!list.length && (
              <tr>
                <td className="noRows" colSpan={7}>
                  没有匹配的批次
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <footer className="between sm">
          <small>
            显示 {count ? current * 50 + 1 : 0}–
            {Math.min(count, current * 50 + 50)} / 共 {count} 个批次
          </small>
          <div className="row">
            <Btn disabled={!current} on={() => page(current - 1)}>
              上一页
            </Btn>
            第 {current + 1} / {Math.max(1, Math.ceil(count / 50))} 页
            <Btn
              disabled={(current + 1) * 50 >= count}
              on={() => page(current + 1)}
            >
              下一页
            </Btn>
          </div>
        </footer>
      </section>
      {detail && (
        <Detail
          b={detail}
          close={() => show(undefined)}
          remove={() => ask([detail])}
        />
      )}
      {creating && (
        <CatalogCreate
          segDefault={kind === 2}
          close={() => create(false)}
          create={finish}
        />
      )}
      {!!moving.length && (
        <RecyclePrompt items={moving} close={() => ask([])} accept={accept} />
      )}
      {notice && (
        <div role="status" className="catToast">
          {notice.text}
        </div>
      )}
    </>
  );
}

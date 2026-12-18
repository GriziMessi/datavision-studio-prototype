import { createRow, moveToTrash } from "../../models/catalogStore";
import { h, Fragment, translate } from "../../i18n";
import { useContext, useEffect, useRef, useState } from "react";
import { CloudUpload, ListChecks, Plus, RefreshCw, Trash2 } from "lucide-react";
import { ctx, Head, Btn, Empty, Find, Seg } from "../../components/ui";
import {
  appendAttributes,
  getRows,
  ingest,
  parseTags,
  presets,
  views,
  type Item,
} from "../../models/importModel";
import { ImportSources } from "./importSources";
import { Intro, TrashLink } from "../catalog/batches";
import "./import.css";

function NewBatch({
  create,
}: {
  create: (name: string, seg: boolean, labels: string[]) => void;
}) {
  const [name, edit] = useState(""),
    [seg, select] = useState(0),
    [tags, change] = useState(""),
    [all, more] = useState(false);
  const chosen = parseTags(tags);
  return (
    <div className="newBatch stack">
      <div className="grid2">
        <label className="stack">
          <b>批次名称</b>
          <input
            autoFocus
            placeholder="例如：11-06 手机巡检图"
            value={name}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        <div role="group" aria-label="导出格式" className="stack">
          <b>
            导出格式　<small>一次导出只能选一种</small>
          </b>
          <Seg
            list={["detection 检测框", "segmentation 分割"]}
            index={seg}
            set={select}
          />
        </div>
      </div>
      <label className="stack">
        <b>
          批次标签　<small>逗号分隔，不限数量</small>
        </b>
        <input
          value={tags}
          placeholder="例如：绝缘子,破损,鸟巢"
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <small>内置标签（来自当前账号的自定义标签，点击加入）</small>
      <div className="row tokens">
        {presets.slice(0, all ? presets.length : 12).map((t) => (
          <button
            key={t}
            className={"chip" + (chosen.includes(t) ? " blue" : "")}
            aria-pressed={chosen.includes(t)}
            onClick={() =>
              change(
                (chosen.includes(t)
                  ? chosen.filter((x) => x !== t)
                  : [...chosen, t]
                ).join(","),
              )
            }
          >
            {t}
          </button>
        ))}
        <button className="chip blue" onClick={() => more(!all)}>
          {all ? "收起" : "全部 " + presets.length + " 个"}
        </button>
      </div>
      <div className="between">
        <small>标签会下发给标注员作为可选项，标注结果按标签统计。</small>
        <Btn
          cls="primary"
          icon={Plus}
          disabled={!name.trim()}
          on={() => create(name.trim(), !!seg, chosen)}
        >
          创建并选中
        </Btn>
      </div>
    </div>
  );
}

function ConfirmMove({
  names,
  close,
  accept,
}: {
  names: string[];
  close: () => void;
  accept: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog className="moveBatch" ref={ref} onCancel={close}>
      <h2>确认移入回收站？</h2>
      <p>
        {names.length === 1
          ? "「" + names[0] + "」"
          : "已选 " + names.length + " 个批次"}{" "}
        将移入回收站，30 天内可恢复。
      </p>
      <div className="row">
        <Btn on={close}>取消</Btn>
        <Btn cls="bad" icon={Trash2} on={accept}>
          确认移入回收站
        </Btn>
      </div>
    </dialog>
  );
}
export function ImportPage() {
  const { id, go } = useContext(ctx);
  const [rows, update] = useState(getRows),
    [q, search] = useState(""),
    [tags, edit] = useState(""),
    [view, setView] = useState(0);
  const [multi, manage] = useState(false),
    [chosen, check] = useState<number[]>([]),
    [moving, confirm] = useState<number[]>([]);
  const [show, expand] = useState(false),
    [busy, refreshing] = useState(false),
    [note, notice] = useState<{ text: string }>();
  const [limit, showCount] = useState(50);
  const b = rows.find((x) => x.i === id) ?? rows[0];
  const list = rows.filter((x) =>
    (x.name + " " + x.id + " " + translate(x.name + " " + x.id))
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const typed = parseTags(tags),
    effective = typed.length ? typed : b?.names || [];
  const log = b?.entries || [];
  const totals = [
    b?.num ?? 0,
    log.filter((x) => x.status === "重复").length,
    log.filter((x) => x.status === "阻断").length,
    b?.assets.size ?? 0,
  ];
  const notify = (text: string) => notice({ text });
  const tileBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (note) {
      const timer = setTimeout(() => notice(undefined), 3500);
      return () => clearTimeout(timer);
    }
  }, [note]);
  useEffect(() => {
    if (busy) {
      const timer = setTimeout(() => refreshing(false), 550);
      return () => clearTimeout(timer);
    }
  }, [busy]);
  useEffect(() => {
    showCount(50);
  }, [b?.i]);
  useEffect(() => {
    if (tileBox.current) tileBox.current.scrollTop = 0;
  }, [q]);
  const select = (i: number) => {
    if (multi)
      check(
        chosen.includes(i) ? chosen.filter((n) => n !== i) : [...chosen, i],
      );
    else go(0, i);
  };
  function create(name: string, seg: boolean, names: string[]) {
    const row = createRow(name, seg, names);
    update(getRows());
    search("");
    manage(false);
    check([]);
    edit("");
    setView(0);
    expand(false);
    go(0, row.i);
    if (tileBox.current) tileBox.current.scrollTop = 0;
    notify("已创建并选中「" + name + "」");
  }
  function remove() {
    moveToTrash(moving);
    const next = getRows();
    if (b && moving.includes(b.i)) go(0, next[0]?.i ?? 0);
    update(next);
    notify("已移入回收站 " + moving.length + " 个批次");
    confirm([]);
    check([]);
    manage(false);
  }
  function append() {
    if (!b) return notify("请先选择批次。");
    if (!typed.length && !view) return notify("请先选择视角或填写素材标签。");
    const n = appendAttributes(b, view, typed);
    update(getRows());
    notify(
      n
        ? "已向 " + n + " 张未提交素材追加属性。"
        : "当前批次没有可追加属性的未提交素材。",
    );
  }
  function send(items: Item[], label = "") {
    if (!b || !getRows().includes(b)) return notify("请选择有效的目标批次。");
    const count = ingest(b, items, label, view, effective);
    update(getRows());
    notify(
      "本次处理 " +
        items.length +
        " 项，成功 " +
        count +
        " 项" +
        (count < items.length ? "，请查看右侧重复或阻断原因。" : "。"),
    );
  }
  return (
    <>
      <Head
        title="批次导入"
        sub="新版不设项目层级：先建批次并锁定额度标签与导出格式，再把图片、视频帧、摄像头快照与对象存储素材导入该批次，标注员按批次领取。"
      >
        <Btn
          icon={RefreshCw}
          cls={busy ? "spin" : ""}
          on={() => {
            const fresh = getRows();
            update(fresh);
            refreshing(true);
            notify("批次已刷新，共 " + fresh.length + " 个批次。");
          }}
        >
          刷新批次
        </Btn>
        <Btn
          icon={CloudUpload}
          cls="primary"
          on={() =>
            document
              .getElementById("source")
              ?.scrollIntoView({ behavior: "smooth" })
          }
        >
          导入素材
        </Btn>
      </Head>
      <div className="import">
        <div className="column">
          <section className="card">
            <Intro
              i={1}
              title="选择批次"
              sub="批次决定标签集合与导出格式，导入后不可更改；同一批次的数据在复核页统一质检出库。"
            >
              <TrashLink />
              <Btn
                icon={ListChecks}
                on={() => {
                  manage(!multi);
                  check([]);
                }}
              >
                {multi ? "退出批量" : "批量管理"}
              </Btn>
              {!multi && (
                <Btn
                  icon={Trash2}
                  cls="bad"
                  disabled={!b}
                  on={() => confirm([b.i])}
                >
                  删除当前批次
                </Btn>
              )}
              <Btn icon={Plus} on={() => expand(!show)}>
                {show ? "收起新建" : "新建批次"}
              </Btn>
            </Intro>
            <div className="row">
              <Find width={390} value={q} set={search} />
              <small>
                {list.length} / {rows.length} 个批次
              </small>
            </div>
            {multi && (
              <div className="row sm multiLine">
                <span>
                  已选 <strong>{chosen.length}</strong> 个批次
                </span>
                <Btn
                  disabled={!list.length}
                  on={() =>
                    check(
                      Array.from(new Set([...chosen, ...list.map((x) => x.i)])),
                    )
                  }
                >
                  全选当前结果
                </Btn>
                <Btn disabled={!chosen.length} on={() => check([])}>
                  清空选择
                </Btn>
                <Btn
                  cls="bad"
                  icon={Trash2}
                  disabled={!chosen.length}
                  on={() => confirm(chosen)}
                >
                  批量移入回收站
                </Btn>
              </div>
            )}
            <div
              className="tiles"
              role="listbox"
              aria-label="批次列表"
              aria-multiselectable={multi}
              ref={tileBox}
            >
              {list.map((x) => {
                const active = multi ? chosen.includes(x.i) : x.i === b?.i;
                return (
                  <button
                    role="option"
                    aria-selected={active}
                    className={active ? "selected" : ""}
                    title={x.name}
                    onClick={() => select(x.i)}
                    key={x.i}
                  >
                    <span className="between">
                      {multi && (
                        <i aria-hidden className="boxMark">
                          {active ? "✓" : ""}
                        </i>
                      )}
                      <b className="ell">{x.name}</b>
                      <span className="chip blue">{x.type}</span>
                    </span>
                    <small>
                      {x.num} 张 · {x.tags} 个标签
                    </small>
                    <span className="between">
                      <span className="chip">
                        {x.stored ? "已入库" : "open"}
                      </span>
                      <code>{x.id.slice(0, 8)}</code>
                    </span>
                  </button>
                );
              })}
              {!list.length && (
                <small>{q ? "没有匹配的批次" : "暂无批次，请新建批次。"}</small>
              )}
            </div>
            {show && <NewBatch create={create} />}
          </section>
          <section className="card">
            <Intro
              i={2}
              title="素材属性"
              sub="视角缺失的图片不能提交审阅；素材标签留空时继承批次标签。"
            />
            <div className="grid2">
              <div className="stack">
                <b>
                  视角　<small>图片级属性</small>
                </b>
                <Seg list={views} index={view} set={setView} />
              </div>
              <label className="stack">
                <b>
                  素材标签　<small>留空继承批次标签</small>
                </b>
                <input
                  value={tags}
                  onChange={(e) => edit(e.target.value)}
                  placeholder="例如：车辆,人员"
                />
              </label>
            </div>
            <div className="row tokens dispatch">
              <small>即将下发：</small>
              {effective.length ? (
                effective.map((t) => (
                  <span className="chip blue" key={t}>
                    {t}
                  </span>
                ))
              ) : (
                <small>尚未配置标签</small>
              )}
            </div>
            <div className="between attrs">
              <small>
                把上面的视角和素材标签追加到当前批次已导入、尚未提交的素材；保留已有标签与标注框，已提交/已入库素材不受影响。
              </small>
              <Btn on={append}>追加属性到当前批次素材</Btn>
            </div>
          </section>
          <section className="card" id="source">
            <Intro
              i={3}
              title="导入来源"
              sub="所有来源最终都落成图片资产；视频与摄像头先在后端抽帧，再逐帧进入批次。"
            />
            <ImportSources key={b?.id || "empty"} send={send} alert={notify} />
          </section>
        </div>
        <aside className="column">
          <section className="card">
            <Intro title="当前批次" sub={b?.name || "尚未选择批次"} />
            <div className="grid2 mini">
              {["图片", "重复", "阻断", "本次"].map((x, i) => (
                <div key={x}>
                  {x}
                  <strong>{totals[i]}</strong>
                </div>
              ))}
            </div>
            <div className="stack meta">
              <div className="between">
                <span>导出格式</span>
                <div>{b?.type || "—"}</div>
              </div>
              <div className="between">
                <span>标签</span>
                <div>{b?.names.join("、") || "暂无"}</div>
              </div>
              <div className="between">
                <span>批次 ID</span>
                <code>{b?.id || "—"}</code>
              </div>
            </div>
          </section>
          <section className="card">
            <Intro title="本次导入" sub="导入结果会实时出现在这里" />
            {!log.length ? (
              <Empty title="暂无导入记录" sub="选择来源后开始导入。" />
            ) : (
              <div className="importLog stack">
                {log.slice(0, limit).map((r, n) => {
                  const a = r.key ? b.assets.get(r.key) : undefined;
                  return (
                    <div key={n}>
                      <div className="between">
                        <b className="ell" title={r.name}>
                          {r.name}
                        </b>
                        <span
                          style={{
                            color:
                              r.status === "成功"
                                ? "var(--ok)"
                                : r.status === "阻断"
                                  ? "var(--bad)"
                                  : "var(--warn)",
                          }}
                        >
                          {r.status}
                        </span>
                      </div>
                      <small>
                        {r.note}
                        {a
                          ? " · " +
                            views[a.view] +
                            " · " +
                            (a.tags.join("、") || "暂无标签")
                          : ""}
                      </small>
                    </div>
                  );
                })}
                {limit < log.length && (
                  <Btn on={() => showCount(limit + 50)}>查看更多</Btn>
                )}
              </div>
            )}
          </section>
        </aside>
      </div>
      {note && (
        <div role="status" className="importToast">
          {note.text}
        </div>
      )}
      {!!moving.length && (
        <ConfirmMove
          names={rows.filter((x) => moving.includes(x.i)).map((x) => x.name)}
          close={() => confirm([])}
          accept={remove}
        />
      )}
    </>
  );
}

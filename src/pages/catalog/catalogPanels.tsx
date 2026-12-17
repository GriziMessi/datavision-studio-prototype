import {h} from "../../i18n";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Pentagon, Square, Trash2, X, Plus } from "lucide-react";
import { ctx, Btn, Seg, user } from "../../components/ui";
import { createdAt, type CatalogRow } from "../../models/catalogStore";
import { parseTags, presets } from "../../models/importModel";
import "./catalog.css";

export function CatalogModal({
  drawer = false,
  title,
  close,
  children,
}: {
  drawer?: boolean;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={"catModal " + (drawer ? "catDrawer" : "catPrompt")}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="catBody">
        <header className="between">
          <div>
            {drawer && <p>批次详情</p>}
            <h2>{title}</h2>
          </div>
          <button aria-label="关闭" onClick={close}>
            <X size={15} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Detail({
  b,
  close,
  remove,
}: {
  b: CatalogRow;
  close: () => void;
  remove: () => void;
}) {
  const { go } = useContext(ctx);
  const progress = ((b.done * 100) / (b.num || 1)).toFixed(1) + "%";
  return (
    <CatalogModal drawer title={b.name} close={close}>
      <b className={"chip " + (b.seg ? "green" : "blue")}>
        {b.seg ? <Pentagon size={12} /> : <Square size={12} />}
        {b.seg ? "分割" : "检测"}
      </b>
      <div className="catFacts grid2">
        {["素材总数", "已标注", "创建人", "创建时间"].map((label, n) => (
          <div key={label}>
            <small>{label}</small>
            <strong>
              {[b.num + " 张", b.done + " 张", user, createdAt(b)][n]}
            </strong>
          </div>
        ))}
      </div>
      <h3>标注进度</h3>
      <div className="bar">
        <i style={{ width: progress }} />
      </div>
      <div className="between">
        <small>
          {b.done} / {b.num}
        </small>
        <small>{progress}</small>
      </div>
      <h3>批次标签</h3>
      <div className="catTags row">
        {b.names.length ? (
          b.names.map((t) => <span key={t}>{t}</span>)
        ) : (
          <small>暂无标签</small>
        )}
      </div>
      <footer className="row">
        <Btn cls="bad" on={remove}>
          移入回收站
        </Btn>
        <Btn
          on={() => go(3, b.i)}
          disabled={!b.done}
          title={b.done ? "" : "暂无已标注素材"}
        >
          进入复核
        </Btn>
        <Btn cls="primary" on={() => go(0, b.i)}>
          进入导入
        </Btn>
      </footer>
    </CatalogModal>
  );
}
export function CatalogCreate({
  segDefault,
  close,
  create,
}: {
  segDefault: boolean;
  close: () => void;
  create: (name: string, seg: boolean, tags: string[]) => void;
}) {
  const [name, edit] = useState(""),
    [type, choose] = useState(+segDefault),
    [tags, update] = useState(""),
    [all, show] = useState(false);
  const current = parseTags(tags);
  return (
    <CatalogModal title="新建批次" close={close}>
      <label className="stack">
        <b>批次名称</b>
        <input
          value={name}
          onChange={(e) => edit(e.target.value)}
          placeholder="例如：11-06 手机巡检图"
        />
      </label>
      <div className="stack">
        <b>
          导出格式　<small>一次导出只能选一种</small>
        </b>
        <Seg
          list={["detection 检测框", "segmentation 分割"]}
          index={type}
          set={choose}
        />
      </div>
      <label className="stack">
        <b>
          批次标签　<small>逗号分隔，不限数量</small>
        </b>
        <input
          value={tags}
          onChange={(e) => update(e.target.value)}
          placeholder="例如：绝缘子,破损,鸟巢"
        />
      </label>
      <div className="stack">
        <small>内置标签（点击加入）</small>
        <div className="row catTags">
          {presets.slice(0, all ? presets.length : 12).map((t) => (
            <button
              key={t}
              className={"chip " + (current.includes(t) ? "blue" : "")}
              aria-pressed={current.includes(t)}
              onClick={() =>
                update(
                  (current.includes(t)
                    ? current.filter((x) => x !== t)
                    : [...current, t]
                  ).join(","),
                )
              }
            >
              {t}
            </button>
          ))}
          <button className="chip blue" onClick={() => show(!all)}>
            {all ? "收起" : "全部 " + presets.length + " 个"}
          </button>
        </div>
      </div>
      <footer className="row">
        <Btn on={close}>取消</Btn>
        <Btn
          icon={Plus}
          cls="primary"
          on={() => create(name.trim(), !!type, current)}
          disabled={!name.trim()}
        >
          创建并选中
        </Btn>
      </footer>
    </CatalogModal>
  );
}
export function RecyclePrompt({
  items,
  close,
  accept,
}: {
  items: CatalogRow[];
  close: () => void;
  accept: () => void;
}) {
  return (
    <CatalogModal title="确认移入回收站？" close={close}>
      <p>
        {items.length === 1
          ? "「" + items[0].name + "」"
          : "所选 " + items.length + " 个批次"}
        将移入回收站，30 天内可恢复。本次操作仅作用于本地模拟数据。
      </p>
      <footer className="row">
        <Btn on={close}>取消</Btn>
        <Btn icon={Trash2} cls="bad" on={accept}>
          确认移入回收站
        </Btn>
      </footer>
    </CatalogModal>
  );
}

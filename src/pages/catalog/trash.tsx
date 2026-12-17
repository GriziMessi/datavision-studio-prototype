import {h,Fragment,translate} from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { RefreshCw, RotateCcw, Search } from "lucide-react";
import { Btn, Head, user } from "../../components/ui";
import { Intro } from "./batches";
import { getTrash, restoreRows } from "../../models/catalogStore";
import "./trash.css";

type RecordRow = ReturnType<typeof getTrash>[number];

const columns = [
  ["批次", "20.05%"],
  ["原状态", "8.75%"],
  ["素材", "19.05%"],
  ["创建人", "9.35%"],
  ["删除信息", "13.79%"],
  ["可恢复至", "16.17%"],
  ["操作", "9.67%"],
];

function ConfirmRestore({
  rows,
  cancel,
  accept,
}: {
  rows: RecordRow[];
  cancel: () => void;
  accept: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog
      className="trashConfirm"
      ref={dialog}
      aria-labelledby="restoreTitle"
      aria-describedby="restoreHint"
      onCancel={cancel}
    >
      <h2 id="restoreTitle">
        {rows.length === 1 ? "恢复批次" : "批量恢复 " + rows.length + " 个批次"}
      </h2>
      <ul>
        {rows.map((row) => (
          <li className="between" key={row.i}>
            <b>{row.name}</b>
            <code>{row.id.slice(0, 8)}</code>
          </li>
        ))}
      </ul>
      <p id="restoreHint">
        批次将回到批次中心，保留素材、标注和复核记录。旧领取租约不会恢复。
      </p>
      <div className="row">
        <Btn on={cancel}>取消</Btn>
        <Btn icon={RotateCcw} cls="primary" on={accept}>
          确认恢复
        </Btn>
      </div>
    </dialog>
  );
}

export function TrashPage() {
  const [allRows, setRows] = useState(getTrash);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState<number[]>([]);
  const [pending, setPending] = useState<RecordRow[]>([]);
  const [notice, setNotice] = useState<{ text: string; refresh?: boolean }>();
  const rows = allRows.filter((row) =>
    (row.name + " " + row.id+" "+translate(row.name + " " + row.id)).toLowerCase().includes(query),
  );
  const selected = rows.filter((row) => checked.includes(row.i));
  const allSelected = !!rows.length && selected.length === rows.length;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  function search(value: string) {
    const next = value.trim().toLowerCase();
    if (query !== next) setChecked([]);
    setQuery(next);
  }

  function toggle(id: number) {
    setChecked((ids) =>
      ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id],
    );
  }

  function reloadRows() {
    const fresh = getTrash();
    setRows(fresh);
    setChecked((ids) => ids.filter((id) => fresh.some((row) => row.i === id)));
    return fresh.length;
  }

  function refresh() {
    const count = reloadRows();
    setNotice({
      text: "回收站已刷新，共 " + count + " 个批次。",
      refresh: true,
    });
  }

  function restore() {
    const restored = restoreRows(pending.map((row) => row.i));
    reloadRows();
    setPending([]);
    setNotice({
      text:
        restored === pending.length
          ? "已恢复 " + restored + " 个批次，可在批次中心查看。"
          : "已恢复 " +
            restored +
            " 个批次，另有 " +
            (pending.length - restored) +
            " 个批次无法恢复。",
    });
  }

  return (
    <>
      <Head
        area="新版平台 · 批次管理"
        title="回收站"
        sub="移入回收站的批次默认保留 30 天；恢复后素材、标注和复核记录原样回来，旧领取租约不会恢复。"
      >
        <Btn on={refresh} icon={RefreshCw} cls={notice?.refresh ? "spin" : ""}>
          刷新
        </Btn>
      </Head>
      <section className="panel trash">
        <Intro
          title="已删除批次"
          sub={
            "共 " +
            rows.length +
            " 个批次；可恢复至到期时间前，开始永久清理后不再进入恢复流程。"
          }
        >
          <Search size={15} />
          <input
            type="search"
            aria-label="批次名称或 ID"
            placeholder="批次名称或 ID"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (!e.target.value) search("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing)
                search(input);
            }}
          />
          <Btn on={() => search(input)}>搜索</Btn>
        </Intro>
        {!!selected.length && (
          <div className="row sm trashSelection">
            <span>
              已选 <strong>{selected.length}</strong> 个批次
            </span>
            <Btn icon={RotateCcw} cls="primary" on={() => setPending(selected)}>
              批量恢复
            </Btn>
            <Btn on={() => setChecked([])}>清空选择</Btn>
          </div>
        )}
        <table>
          <thead>
            <tr>
              <th style={{ width: 44 }}>
                <input
                  type="checkbox"
                  aria-label="全选本页"
                  disabled={!rows.length}
                  checked={allSelected}
                  ref={(el) => {
                    if (el)
                      el.indeterminate = !!selected.length && !allSelected;
                  }}
                  onChange={() =>
                    setChecked(allSelected ? [] : rows.map((row) => row.i))
                  }
                />
              </th>
              {columns.map(([name, width]) => (
                <th key={name} style={{ width }}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.i}
                className={checked.includes(row.i) ? "trashChecked" : ""}
                onClick={(event) => {
                  if (
                    (event.target as Element).closest("button, input") ||
                    window.getSelection()?.toString()
                  )
                    return;
                  toggle(row.i);
                }}
              >
                <td>
                  <input
                    type="checkbox"
                    aria-label={"选择 " + row.name + " " + row.id.slice(0, 8)}
                    checked={checked.includes(row.i)}
                    onChange={() => toggle(row.i)}
                  />
                </td>
                <td>
                  <b>{row.name}</b>
                  <br />
                  <code title={row.id}>{row.id.slice(0, 8)}</code>
                  {row.reason && (
                    <>
                      <br />
                      <small>原因：{row.reason}</small>
                    </>
                  )}
                </td>
                <td>
                  <span className="chip">
                    {row.stored ? "已入库" : "进行中"}
                  </span>
                </td>
                <td>
                  {row.num} 张<br />
                  <small>
                    待标注 {row.num - row.done} · 已复核 {row.done} · 已入库{" "}
                    {row.stored ? row.num : 0}
                  </small>
                </td>
                <td>{user}</td>
                <td>
                  {user}
                  <br />
                  <small>{row.deleted}</small>
                </td>
                <td>
                  {row.expires}
                  <br />
                  <small>剩余 {row.days} 天</small>
                </td>
                <td>
                  <Btn
                    cls="primary sm"
                    icon={RotateCcw}
                    on={() => setPending([row])}
                  >
                    恢复
                  </Btn>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="trashEmpty" colSpan={8}>
                  {allRows.length
                    ? "没有匹配的批次，请更换关键词或清空搜索框。"
                    : "回收站暂无批次。"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      {!!pending.length && (
        <ConfirmRestore
          rows={pending}
          cancel={() => setPending([])}
          accept={restore}
        />
      )}
      {notice && (
        <div className="trashNotice" role="status">
          {notice.text}
        </div>
      )}
    </>
  );
}

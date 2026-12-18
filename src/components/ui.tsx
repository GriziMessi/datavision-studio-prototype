import { getRows } from "../models/importModel";
import { h } from "../i18n";
import { createContext, useContext, type ReactNode } from "react";
import { Search, Inbox, type LucideIcon } from "lucide-react";
export const ctx = createContext({
  page: 0,
  id: 0,
  go: (_page: number, _id?: number) => {},
});
import { batches, labels, user } from "../mocks/catalog";
export { batches, labels, user };
export type N = ReactNode;
export function Btn({
  icon: I,
  children,
  on,
  cls = "",
  title = "",
  disabled = false,
  size = 14,
}: {
  icon?: LucideIcon;
  children?: N;
  on?: () => void;
  cls?: string;
  title?: string;
  disabled?: boolean;
  size?: number;
}) {
  return (
    <button
      className={"btn " + cls + (children ? "" : " iconOnly")}
      onClick={on}
      aria-disabled={!on}
      disabled={disabled}
      title={title || (!on ? "只读展示" : "")}
    >
      {I && <I size={size} />}
      {children}
    </button>
  );
}
export function Head({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children?: N;
}) {
  return (
    <header className="head between">
      <div>
        <h1>{title}</h1>
        <p className="sub">{sub}</p>
      </div>
      <div className="row">{children}</div>
    </header>
  );
}
export function Find({
  value,
  set,
  placeholder = "搜索批次名称或 ID",
  width = 360,
}: {
  value: string;
  set: (s: string) => void;
  placeholder?: string;
  width?: number;
}) {
  return (
    <label className="find" style={{ width }}>
      <Search size={14} />
      <input
        type="search"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
export function Select({
  items,
  index,
  set,
  width = 110,
}: {
  items: string[];
  index: number;
  set: (i: number) => void;
  width?: number;
}) {
  return (
    <select
      aria-label={items[0]}
      style={{ width }}
      value={index}
      onChange={(e) => set(+e.target.value)}
    >
      {items.map((x, i) => (
        <option key={i} value={i}>
          {x}
        </option>
      ))}
    </select>
  );
}
export function Empty({
  title,
  sub,
  icon: I = Inbox,
  children,
}: {
  title: string;
  sub: string;
  icon?: LucideIcon;
  children?: N;
}) {
  return (
    <div className="empty">
      <span>
        <I size={20} />
      </span>
      <strong>{title}</strong>
      <p>{sub}</p>
      {children}
    </div>
  );
}
export function Seg({
  list,
  index,
  set,
}: {
  list: string[];
  index: number;
  set: (i: number) => void;
}) {
  return (
    <div className="seg row">
      {list.map((x, i) => (
        <button
          className={i === index ? "active" : ""}
          key={i}
          onClick={() => set(i)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
export function BatchSelect({ all = false }) {
  let { page, id, go } = useContext(ctx);
  const choices = getRows().filter((b) => all || b.done);
  const offset = all ? 1 : 0;
  return (
    <Select
      width={240}
      index={choices.findIndex((b) => b.i === id) + offset}
      set={(i) => go(page, choices[i - offset]?.i ?? -1)}
      items={[
        ...(all ? ["全部批次"] : []),
        ...choices.map((b) => b.name + (all ? "（" + b.num + " 张）" : "")),
      ]}
    />
  );
}

import {h,translate} from "../i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import "./resultActions.css";

export function ResultDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="resultDialog"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="column">
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function useResultNotice() {
  const [notice, set] = useState<{ message: string }>();
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => set(undefined), 3600);
    return () => clearTimeout(timer);
  }, [notice]);
  return {
    notify: (message: string) => set({ message }),
    message: notice && (
      <div className="resultNotice" role="status">
        {notice.message}
      </div>
    ),
  };
}

export function download(name: string, file: Blob) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = translate(name);
  document.body.append(a);
  try {
    a.click();
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

type LabelRow = {
  name: string;
  d: number;
  type: number;
  count: number;
  images: number;
};
export function statsCSV(rows: LabelRow[], devices: string[]) {
  const values = [
    ["序号", "端", "标签名称", "标注类型", "实例数量", "覆盖图片数"],
    ...rows.map((r, i) => [
      i + 1,
      devices[r.d],
      r.name,
      r.type === 1 ? "检测框 bbox" : "分割 mask",
      r.count,
      r.images,
    ]),
  ];
  const csv = values
    .map((row) =>
      row.map((v) => '"' + translate(String(v)).replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n");
  return new Blob(["\uFEFF", csv, "\r\n"], { type: "text/csv;charset=utf-8" });
}

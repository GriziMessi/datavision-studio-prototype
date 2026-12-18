import { getRows } from "./models/importModel";
import { reviewBatch } from "./models/annotation";
import { Language } from "./components/Language";
import { h, Fragment, translate, useEnglish } from "./i18n";
import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import {
  CloudUpload,
  Boxes,
  PenTool,
  ShieldCheck,
  ChartColumn,
  Trash2,
  Activity,
  Cpu,
  Moon,
  Sun,
} from "lucide-react";
import { ctx, BatchSelect, batches } from "./components/ui";
import { Account, Login, hasSession, saveSession } from "./components/account";
import { ImportPage } from "./pages/import/importPage";
import { Catalog } from "./pages/catalog/batches";
import { TrashPage } from "./pages/catalog/trash";
import { Training } from "./pages/training/training";
import { Annotate } from "./pages/Annotate";
import { Review } from "./pages/quality";
import { Stats, Health } from "./pages/reports";
import "./style.css";
const pages = [
  ImportPage,
  Catalog,
  Annotate,
  Review,
  Stats,
  TrashPage,
  Health,
  Training,
];
const names = [
  "导入",
  "批次",
  "标注",
  "复核",
  "统计",
  "回收站",
  "健康",
  "训练",
];
const crumbs = [
  "数据导入",
  "批次中心",
  "标注工作区",
  "复核与导出",
  "标注成果统计",
  "批次回收站",
  "系统健康",
  "模型训练",
];
const routes = [
  "import",
  "batches",
  "annotate",
  "admin-qc",
  "stats",
  "trash",
  "health",
  "train",
];
const defaults = [batches[0].i, 0, -1, 2, -1, 0, 0, 0];
function read() {
  const page = Math.max(0, routes.indexOf(location.hash.split("/")[2]));
  const i = Number(location.hash.split("/")[3]);
  const selected = getRows().find((b) => b.i === i);
  return {
    page,
    id:
      selected && (page !== 3 || selected.done)
        ? i
        : page === 3
          ? reviewBatch()
          : page === 0
            ? (getRows()[0]?.i ?? -1)
            : defaults[page],
  };
}
function App() {
  const [signedIn, setSignedIn] = useState(hasSession);
  function switchSession(next: boolean) {
    saveSession(next);
    history.replaceState(null, "", next ? "#/v1/import" : "#/login");
    setSignedIn(next);
  }
  return signedIn ? (
    <Workspace logout={() => switchSession(false)} />
  ) : (
    <Login enter={() => switchSession(true)} />
  );
}
function Workspace({ logout }: { logout: () => void }) {
  const [{ page, id }, set] = useState(read),
    [dark, theme] = useState(false);
  useEffect(() => {
    let update = () => set(read());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const en = useEnglish();
  useEffect(() => {
    document.title =
      translate(crumbs[page]) + " · " + translate("视觉数据生产工作台");
  }, [page, en]);
  function go(
    p: number,
    i = p === 3
      ? reviewBatch()
      : p === 0
        ? (getRows()[0]?.i ?? -1)
        : defaults[p],
  ) {
    location.hash =
      "/v1/" +
      routes[p] +
      (i === defaults[p] && p !== 0 && p !== 3 ? "" : "/" + i);
  }
  let Page = pages[page],
    step = [0, -1, 2, 3][page] ?? -1;
  return (
    <ctx.Provider value={{ page, id, go }}>
      <div className={"app page" + page + (dark ? " dark" : "")}>
        <nav>
          <div className="brand">V1</div>
          {[
            CloudUpload,
            Boxes,
            PenTool,
            ShieldCheck,
            ChartColumn,
            Trash2,
            Activity,
            Cpu,
          ].map((Icon, i) => (
            <button
              title={crumbs[i]}
              key={i}
              onClick={() => go(i)}
              className={i === page ? "active" : ""}
            >
              <Icon size={19} strokeWidth={1.8} />
              {en && i === 1 ? "Batches" : names[i]}
            </button>
          ))}
        </nav>
        <div className="body">
          <header className="top">
            <div className="row">
              视觉数据生产工作台<span style={{ opacity: 0.45 }}>/</span>
              <b>{crumbs[page]}</b>
            </div>
            {step >= 0 && (
              <div className="steps">
                {["导入", "预标", "标注", "复核", "导出"].map((s, i) => (
                  <span
                    className={i < step ? "done" : i === step ? "current" : ""}
                    key={i}
                  >
                    <em>{i < step ? "✓" : i + 1}</em>
                    {s}
                  </span>
                ))}
              </div>
            )}
            <div className="row right">
              {page === 2 && (
                <>
                  批次
                  <BatchSelect all />
                </>
              )}
              {page === 3 && <BatchSelect />}
              {page === 4 && (
                <select aria-label="全部批次" disabled>
                  <option>全部批次</option>
                </select>
              )}
              <Language />
              <div className="theme-switch" role="group" aria-label="切换主题">
                <button type="button" aria-pressed={!dark} onClick={() => theme(false)}>
                  <Sun size={15} aria-hidden="true" />浅色
                </button>
                <button type="button" aria-pressed={dark} onClick={() => theme(true)}>
                  <Moon size={15} aria-hidden="true" />深色
                </button>
              </div>
              <Account key={page} logout={logout} />
            </div>
          </header>
          <main key={page}>
            <div className="inner">
              <Page />
            </div>
          </main>
        </div>
      </div>
    </ctx.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

import "./pages.css";
import "./components/account.css";

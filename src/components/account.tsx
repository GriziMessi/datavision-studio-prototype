import { namespace } from "../models/importModel";
import { Language } from "./Language";
import { h, translate, useEnglish } from "../i18n";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { LogOut, RotateCcw } from "lucide-react";
import { user } from "./ui";

// Only a tab-scoped flag is needed for this offline demo.
const sessionKey = "datavision-demo:" + location.pathname;
export function hasSession() {
  try {
    return sessionStorage.getItem(sessionKey) === "active";
  } catch {
    return false;
  }
}
export function saveSession(active: boolean) {
  try {
    if (active) sessionStorage.setItem(sessionKey, "active");
    else sessionStorage.removeItem(sessionKey);
  } catch {
    // File viewers may disallow storage. React state still works until reload.
  }
}

export function Login({ enter }: { enter: () => void }) {
  const [error, setError] = useState("");
  const en = useEnglish();
  useEffect(() => {
    document.title = translate("平台登录 · 视觉数据生产工作台");
  }, [en]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (data.get("username") === user && data.get("password") === user) {
      enter();
    } else {
      setError("用户名或密码错误，请重新输入");
    }
  }
  return (
    <div className="login-screen">
      <Language />
      <form
        className="login-card"
        aria-labelledby="login-title"
        onSubmit={submit}
        onInput={() => setError("")}
        autoComplete="off"
      >
        <h1 id="login-title">平台登录</h1>
        <p>视觉数据生产工作台</p>
        <label>
          用户名
          <input
            name="username"
            type="text"
            required
            placeholder="请输入用户名"
            spellCheck={false}
            autoCapitalize="none"
          />
        </label>
        <label>
          密码
          <input
            name="password"
            type="password"
            required
            placeholder="请输入密码"
          />
        </label>
        <button type="submit">登录</button>
        <div role="alert">{error}</div>
      </form>
    </div>
  );
}

export function Account({ logout }: { logout: () => void }) {
  const en = useEnglish();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div
      className="account"
      ref={root}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        className="user"
        ref={trigger}
        aria-expanded={open}
        aria-controls={open ? "account-options" : undefined}
        onClick={() => setOpen(!open)}
      >
        <i>V</i>
        {user}
        <span>管理员</span>
      </button>
      {open && (
        <div id="account-options">
          <button
            onClick={() => {
              if (
                !window.confirm(
                  en
                    ? "Reset this copy? Local images, batches, annotations and training jobs will be cleared."
                    : "重置此副本？本地图片、批次、标注和训练记录将清空。",
                )
              )
                return;
              try {
                for (const k of Object.keys(localStorage))
                  if (k.startsWith(namespace)) localStorage.removeItem(k);
                location.replace(
                  location.pathname + location.search + "#/v1/import",
                );
                location.reload();
              } catch {
                alert(en ? "Storage unavailable" : "无法访问本地存储");
              }
            }}
          >
            <RotateCcw size={15} />
            {en ? "Reset demo" : "重置演示数据"}
          </button>
          <button onClick={logout}>
            <LogOut size={15} />
            退出登录
          </button>
        </div>
      )}
    </div>
  );
}

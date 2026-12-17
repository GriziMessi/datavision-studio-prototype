import { h, useEnglish } from "../i18n";
import { useState } from "react";
import { Globe, ChevronDown, Check } from "lucide-react";
import { selectLanguage } from "../i18n";
export function Language() {
  const [open, set] = useState(false),
    en = useEnglish();
  return (
    <div
      className="language"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          set(false);
          e.currentTarget.querySelector("button")?.focus();
        }
      }}
    >
      <button type="button" aria-expanded={open} onClick={() => set(!open)}>
        <Globe size={15} />
        语言
        <ChevronDown size={13} />
      </button>
      {open && (
        <div>
          {["简体中文", "English"].map((label, i) => (
            <button
              data-language="true"
              type="button"
              key={label}
              onClick={() => {
                selectLanguage(!!i);
                set(false);
              }}
            >
              {label}
              {!!i === en && <Check size={14} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

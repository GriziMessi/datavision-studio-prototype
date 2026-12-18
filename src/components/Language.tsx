import { h, useEnglish } from "../i18n";
import { useState } from "react";
import { Check } from "lucide-react";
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
      <button type="button" aria-label="语言" aria-expanded={open} onClick={() => set(!open)}>
        <svg width="25" height="25" viewBox="-3 -1 30 26" aria-hidden="true"
          fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <rect x="0" y="1" width="14" height="15" rx="4" fill="var(--blue, #2563eb)" stroke="none" />
          <text data-language="true" x="2" y="12.6" fontSize="10" fill="white" stroke="none">文</text>
          <rect x="10" y="9" width="14" height="14" rx="4" fill="var(--white, white)" strokeWidth="1.4" />
          <path strokeWidth="1.5" d="M14 20l3-8 3 8m-4.8-3h3.6" />
        </svg>
      </button>
      {open && (
        <div>
          {["中文(简体)", "English(US)"].map((label, i) => (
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

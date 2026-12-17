import { createElement, Fragment, useSyncExternalStore } from "react";
import messages from "./en.json";
export { Fragment };
const key = "datavision-language";
let english = false;
try {
  english = localStorage.getItem(key) === "en";
} catch {}
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const useEnglish = () => useSyncExternalStore(subscribe, () => english);
export function selectLanguage(en: boolean) {
  english = en;
  document.documentElement.lang = en ? "en" : "zh-CN";
  try {
    localStorage.setItem(key, document.documentElement.lang);
  } catch {}
  listeners.forEach((fn) => fn());
}
if (typeof document !== "undefined")
  document.documentElement.lang = english ? "en" : "zh-CN";
const dict: Record<string, string> = messages;
export function translate(value: string) {
  if (!english || !/[一-鿿（），。；、：「」]/.test(value)) return value;
  if (Object.hasOwn(dict, value)) return dict[value];
  return value
    .replace(/；/g, ". ")
    .replace(/[「」]/g, " ")
    .replace(/[一-鿿]+/g, (word, index) => {
      const label = dict[word];
      if (!label) return word;
      return (
        (/[a-z0-9]/i.test(value[index - 1] || "") ? " " : "") +
        label +
        (/[a-z0-9]/i.test(value[index + word.length] || "") ? " " : "")
      );
    })
    .replace(/，/g, ", ")
    .replace(/。/g, ". ")
    .replace(/：/g, ": ")
    .replace(/（/g, " (")
    .replace(/）/g, ")")
    .replace(/、/g, ", ");
}
// Translate at the host element boundary. Keep option values and component state language independent.
function display(child: unknown): unknown {
  if (Array.isArray(child)) return child.map(display);
  return typeof child === "string" ? translate(child) : child;
}
export const h: typeof createElement = ((
  tag: any,
  props: any,
  ...children: any[]
) => {
  if (
    english &&
    (typeof tag === "string" || tag === Fragment) &&
    !props?.["data-language"]
  ) {
    props = { ...props };
    for (const attr of ["title", "placeholder", "aria-label", "alt"])
      if (typeof props[attr] === "string") props[attr] = translate(props[attr]);
    if (tag === "option" && props.value == null)
      props.value = children.join("");
    children = children.map(display);
  }
  return createElement(tag, props, ...children);
}) as typeof createElement;

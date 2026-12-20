import { applyAccent } from "@premium-shoe/brand";

export type ThemePref = "light" | "dark" | "system";
const KEY = "ps-theme";

export function getThemePref(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" ? v : "system";
}

export function applyTheme(pref: ThemePref = getThemePref()) {
  const dark = pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#111113" : "#F6F5F2");
}

export function setThemePref(pref: ThemePref) {
  if (pref === "system") localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, pref);
  applyTheme(pref);
}

export function initTheme() {
  applyTheme();
  matchMedia("(prefers-color-scheme: dark)").addEventListener(
    "change",
    () => getThemePref() === "system" && applyTheme(),
  );
  const accent = localStorage.getItem("ps-accent");
  if (accent) applyAccent(accent);
}

export function rememberAccent(hex: string) {
  localStorage.setItem("ps-accent", hex);
  applyAccent(hex);
}

/**
 * Theme switch: System, Dark, or Light. Only the words "dark" or "light" are
 * stored, under one key; System removes the key. src/theme-init.js applies the
 * stored choice before the page is drawn.
 */
import { h } from "./dom.js";

export const THEME_KEY = "rundiff-theme";
export const THEME_COLORS = { light: "#f1f4f9", dark: "#0b111c" };
const CHOICES = [["system", "System"], ["dark", "Dark"], ["light", "Light"]];

export function normalizeTheme(value) {
  return value === "dark" || value === "light" ? value : "system";
}

export function resolveTheme(choice, prefersDark) {
  const theme = normalizeTheme(choice);
  if (theme !== "system") return theme;
  return prefersDark ? "dark" : "light";
}

function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

/** Adds a labeled theme select to `container` and keeps the page's theme in step with it. */
export function mountThemeSwitch(container, {
  storage = browserStorage(),
  media = typeof globalThis.matchMedia === "function" ? globalThis.matchMedia("(prefers-color-scheme: dark)") : null,
  root = globalThis.document?.documentElement,
  meta = globalThis.document?.querySelector?.('meta[name="theme-color"]') ?? null,
} = {}) {
  let choice = "system";
  try { choice = normalizeTheme(storage?.getItem(THEME_KEY)); } catch { choice = "system"; }
  const select = h("select", { id: "theme-choice", className: "theme-select" },
    CHOICES.map(([value, text]) => {
      const option = h("option", { value, text });
      option.value = value;
      return option;
    }));
  select.value = choice;
  const apply = () => {
    const theme = resolveTheme(choice, Boolean(media?.matches));
    root?.setAttribute("data-theme", theme);
    meta?.setAttribute("content", THEME_COLORS[theme]);
  };
  select.addEventListener("change", () => {
    choice = normalizeTheme(select.value);
    try {
      if (choice === "system") storage?.removeItem(THEME_KEY);
      else storage?.setItem(THEME_KEY, choice);
    } catch {
      // A browser that refuses storage still switches for this visit.
    }
    apply();
  });
  media?.addEventListener?.("change", () => { if (choice === "system") apply(); });
  const control = h("div", { className: "theme-switch" }, [
    h("label", { attrs: { for: select.id }, text: "Theme" }),
    select,
  ]);
  container.append(control);
  apply();
  return { control, select, get choice() { return choice; } };
}

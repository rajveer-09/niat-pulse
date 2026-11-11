// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Light and dark themes (a switch in the top bar). Dark is the
 * default; the choice is kept in this browser and applied before the first paint by
 * THEME_BOOT in the root layout, so the page never flashes the other theme.
 */
export type Theme = "light" | "dark";

export const THEME_KEY = "niat-pulse-theme";
export const DEFAULT_THEME: Theme = "dark";

/** Inline script for the root layout: applies a saved choice before anything renders. */
export const THEME_BOOT = `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private windows can refuse storage; the switch still works for this page
  }
}

/** For useSyncExternalStore: calls back whenever <html data-theme> changes. */
export function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

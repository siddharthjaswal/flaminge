export type Theme = "auto" | "light" | "dark";

const KEY = "theme";
/** Matches --ground in globals.css. Colours the phone's status bar. */
export const GROUND = { light: "#f8e8e6", dark: "#17101d" };

/** Runs in <head> before anything is painted, so a saved theme never flashes the other one first. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

const listeners = new Set<() => void>();

export function savedTheme(): Theme {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "auto";
  } catch {
    return "auto"; // Private browsing can block storage.
  }
}

export function showTheme(theme: Theme) {
  if (theme === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = meta.media.includes("dark") ? "dark" : "light";
    meta.content = GROUND[theme === "auto" ? own : theme];
  }
}

export function saveTheme(theme: Theme) {
  try {
    if (theme === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // The theme still changes for this visit.
  }
  showTheme(theme);
  listeners.forEach((listener) => listener());
}

export function onThemeChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

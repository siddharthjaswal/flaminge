export type Mode = "auto" | "light" | "dark";
export type Look = "vice" | "summer" | "gatsby" | "minimal";
/** What someone picked. Looks that are always bright or always dark ignore the mode, but it's remembered. */
export type Theme = { look: Look; mode: Mode };

/** Matches --ground in themes.css. Colours the phone's status bar. A test checks they agree. */
export const GROUND: Record<Look, { light: string; dark: string }> = {
  vice: { light: "#ffd0e4", dark: "#1f0a36" },
  summer: { light: "#d9f1f6", dark: "#d9f1f6" },
  gatsby: { light: "#0f0e0c", dark: "#0f0e0c" },
  minimal: { light: "#ffffff", dark: "#121212" },
};

export const LOOKS: { id: Look; name: string; about: string; hasNight: boolean }[] = [
  { id: "vice", name: "Vice", about: "Pink sunset, neon night", hasNight: true },
  { id: "summer", name: "Summer", about: "Poolside, with lemons", hasNight: false },
  { id: "gatsby", name: "Gatsby", about: "Black, gold and jazz", hasNight: false },
  { id: "minimal", name: "Minimal", about: "Only your clothes", hasNight: true },
];
const hasNight = (look: Look) => LOOKS.find((l) => l.id === look)!.hasNight;

const MODE_KEY = "theme";
const LOOK_KEY = "look";

/** Runs in <head> before anything is painted, so a saved theme never flashes the default one first. */
export const THEME_SCRIPT = `try{var d=document.documentElement.dataset,l=localStorage.getItem("${LOOK_KEY}"),t=localStorage.getItem("${MODE_KEY}");if(${JSON.stringify(
  LOOKS.map((l) => l.id),
)}.includes(l))d.look=l;if((t==="light"||t==="dark")&&!${JSON.stringify(
  LOOKS.filter((l) => !l.hasNight).map((l) => l.id),
)}.includes(l))d.theme=t}catch(e){}`;

const DEFAULT: Theme = { look: "vice", mode: "auto" };
const listeners = new Set<() => void>();
let current: Theme | null = null;

/** Remembered in this browser only. Returns the same object until something changes. */
export function savedTheme(): Theme {
  if (current) return current;
  try {
    const mode = localStorage.getItem(MODE_KEY);
    const look = localStorage.getItem(LOOK_KEY);
    current = {
      look: LOOKS.find((l) => l.id === look)?.id ?? "vice",
      mode: mode === "light" || mode === "dark" ? mode : "auto",
    };
  } catch {
    current = DEFAULT; // Private browsing can block storage.
  }
  return current;
}
export const defaultTheme = () => DEFAULT;

export function showTheme({ look, mode }: Theme) {
  const { dataset } = document.documentElement;
  const forced = hasNight(look) && mode !== "auto" ? mode : null;
  dataset.look = look;
  if (forced) dataset.theme = forced;
  else delete dataset.theme;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = meta.media.includes("dark") ? "dark" : "light";
    meta.content = GROUND[look][forced ?? own];
  }
}

export function saveTheme(change: Partial<Theme>) {
  const theme = { ...savedTheme(), ...change };
  current = theme;
  try {
    localStorage.setItem(LOOK_KEY, theme.look);
    if (theme.mode === "auto") localStorage.removeItem(MODE_KEY);
    else localStorage.setItem(MODE_KEY, theme.mode);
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

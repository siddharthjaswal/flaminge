export type Mode = "auto" | "light" | "dark";
/** The walk-in closets are one look in five colours. themes.css goes by the start of their names. */
export type Closet = "closet-walnut" | "closet-green" | "closet-navy" | "closet-cream" | "closet-oxblood";
export type Look = Closet | "vice" | "summer" | "gatsby" | "minimal";
/** What someone picked. Looks that are always bright or always dark ignore the mode, but it's remembered. */
export type Theme = { look: Look; mode: Mode };

/** Matches --ground in themes.css. Colours the phone's status bar. A test checks they agree. */
export const GROUND: Record<Look, { light: string; dark: string }> = {
  "closet-walnut": { light: "#1d1410", dark: "#1d1410" },
  "closet-green": { light: "#0d1913", dark: "#0d1913" },
  "closet-navy": { light: "#0d1422", dark: "#0d1422" },
  "closet-cream": { light: "#ebe7de", dark: "#ebe7de" },
  "closet-oxblood": { light: "#1f0a0f", dark: "#1f0a0f" },
  vice: { light: "#ffd0e4", dark: "#1f0a36" },
  summer: { light: "#d9f1f6", dark: "#d9f1f6" },
  gatsby: { light: "#0f0e0c", dark: "#0f0e0c" },
  minimal: { light: "#ffffff", dark: "#121212" },
};

export const LOOKS: { id: Look; name: string; about: string; hasNight: boolean }[] = [
  { id: "closet-walnut", name: "Walnut", about: "Lit wood, brass and cashmere", hasNight: false },
  { id: "closet-green", name: "Bottle green", about: "Green lacquer and brass", hasNight: false },
  { id: "closet-navy", name: "Midnight", about: "Navy lacquer and brass", hasNight: false },
  { id: "closet-cream", name: "Ivory", about: "Pale wood in morning light", hasNight: false },
  { id: "closet-oxblood", name: "Oxblood", about: "Deep red lacquer and brass", hasNight: false },
  { id: "vice", name: "Vice", about: "Pink sunset, neon night", hasNight: true },
  { id: "summer", name: "Summer", about: "Poolside, with lemons", hasNight: false },
  { id: "gatsby", name: "Gatsby", about: "Black, gold and jazz", hasNight: false },
  { id: "minimal", name: "Minimal", about: "Only your clothes", hasNight: true },
];
export const isCloset = (look: Look): look is Closet => look.startsWith("closet");
const hasNight = (look: Look) => LOOKS.find((l) => l.id === look)!.hasNight;

const MODE_KEY = "theme";
const LOOK_KEY = "look";

/** Runs in <head> before anything is painted, so a saved theme never flashes the default one first. */
export const THEME_SCRIPT = `try{var d=document.documentElement.dataset,l=localStorage.getItem("${LOOK_KEY}"),t=localStorage.getItem("${MODE_KEY}");if(${JSON.stringify(
  LOOKS.map((l) => l.id),
)}.includes(l))d.look=l;if((t==="light"||t==="dark")&&!${JSON.stringify(
  LOOKS.filter((l) => !l.hasNight).map((l) => l.id),
)}.includes(l))d.theme=t}catch(e){}`;

/** What someone sees until they pick one. The page arrives with it already on. */
export const FIRST_LOOK: Look = "closet-walnut";
const DEFAULT: Theme = { look: FIRST_LOOK, mode: "auto" };
const listeners = new Set<() => void>();
let current: Theme | null = null;

/** Remembered in this browser only. Returns the same object until something changes. */
export function savedTheme(): Theme {
  if (current) return current;
  try {
    const mode = localStorage.getItem(MODE_KEY);
    const look = localStorage.getItem(LOOK_KEY);
    current = {
      look: LOOKS.find((l) => l.id === look)?.id ?? FIRST_LOOK,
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

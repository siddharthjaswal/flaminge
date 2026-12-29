export const BACKDROPS = [
  ["closet", "Closet"],
  ["sunset", "Sunset"],
  ["plain", "Plain"],
] as const;
export type Backdrop = (typeof BACKDROPS)[number][0];

const KEY = "backdrop";
const listeners = new Set<() => void>();
let current: Backdrop | null = null;

/** Remembered in this browser only. */
export function savedBackdrop(): Backdrop {
  if (current) return current;
  try {
    const value = localStorage.getItem(KEY);
    current = BACKDROPS.find(([id]) => id === value)?.[0] ?? "closet";
  } catch {
    current = "closet"; // Private browsing can block storage.
  }
  return current;
}

export function saveBackdrop(backdrop: Backdrop) {
  current = backdrop;
  try {
    localStorage.setItem(KEY, backdrop);
  } catch {
    // It still changes for this visit.
  }
  listeners.forEach((listener) => listener());
}

export function onBackdropChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

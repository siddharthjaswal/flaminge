import { useSyncExternalStore } from "react";

const KEY = "quick-preview";
const CHANGED = "quick-preview-changed";

/** Whether the mirror shows outfits as you pick them. On unless someone switched it off, on this device. */
function quickPreviewOn() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true; // Storage can be blocked.
  }
}

export function setQuickPreview(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {}
  dispatchEvent(new Event(CHANGED));
}

function onQuickPreviewChange(tell: () => void) {
  addEventListener(CHANGED, tell);
  return () => removeEventListener(CHANGED, tell);
}

/** For components. The server doesn't know, and assumes it's on. */
export const useQuickPreview = () => useSyncExternalStore(onQuickPreviewChange, quickPreviewOn, () => true);

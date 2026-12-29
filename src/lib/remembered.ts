import { useSyncExternalStore } from "react";

/** A choice remembered in this browser only, and shared by every part of the page that uses it. */
export function remembered<T extends string>(key: string, usual: T, valid: (value: unknown) => value is T) {
  const listeners = new Set<() => void>();
  let current: T | null = null;
  const read = () => {
    if (current) return current;
    try {
      const saved = localStorage.getItem(key);
      current = valid(saved) ? saved : usual;
    } catch {
      current = usual; // Private browsing can block storage.
    }
    return current;
  };
  const save = (value: T) => {
    current = value;
    try {
      localStorage.setItem(key, value);
    } catch {
      // It still changes for this visit.
    }
    listeners.forEach((tell) => tell());
  };
  const subscribe = (tell: () => void) => {
    listeners.add(tell);
    return () => void listeners.delete(tell);
  };
  // The server can't know, so it starts with the usual one.
  return { use: () => useSyncExternalStore(subscribe, read, () => usual), save };
}

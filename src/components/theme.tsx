"use client";

import { useEffect, useSyncExternalStore } from "react";
import { onThemeChange, savedTheme, saveTheme, showTheme, type Theme } from "@/lib/theme";
import { Segmented } from "./segmented";

/** Brings the status bar colour in line with a saved theme once the page is running. */
export function ThemeSync() {
  useEffect(() => showTheme(savedTheme()), []);
  return null;
}

export function ThemeSwitch() {
  const theme = useSyncExternalStore<Theme>(onThemeChange, savedTheme, () => "auto");
  return (
    <Segmented
      legend="Theme"
      name="theme"
      value={theme}
      onChange={saveTheme}
      options={[
        ["auto", "Match phone"],
        ["light", "Day"],
        ["dark", "Night"],
      ]}
    />
  );
}

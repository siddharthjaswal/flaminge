"use client";

import { useEffect, useSyncExternalStore } from "react";
import { APP_NAME } from "@/lib/app";
import { defaultTheme, LOOKS, onThemeChange, savedTheme, saveTheme, showTheme } from "@/lib/theme";
import { Hanger } from "./hanger";
import { Logo } from "./logo";
import { Segmented } from "./segmented";

/** Brings the status bar colour in line with a saved theme once the page is running. */
export function ThemeSync() {
  useEffect(() => showTheme(savedTheme()), []);
  return null;
}

/** Each choice is drawn in its own colours and lettering, so what you see is what you get. */
export function ThemePicker() {
  const { look, mode } = useSyncExternalStore(onThemeChange, savedTheme, defaultTheme);
  const chosen = LOOKS.find((l) => l.id === look)!;
  return (
    <>
      <fieldset>
        <legend className="sr-only">Theme</legend>
        <div className="grid grid-cols-2 gap-3">
          {LOOKS.map(({ id, name, about }) => (
            <label key={id} className="cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
              <input
                type="radio"
                name="look"
                className="sr-only"
                checked={look === id}
                onChange={() => saveTheme({ look: id })}
              />
              <span className={`block ${look === id ? "outline-4 outline-offset-2 outline-ink" : "outline outline-line"}`}>
                <span
                  aria-hidden
                  data-look={id}
                  className="relative block overflow-hidden bg-ground px-3 pt-3 pb-4 font-sans text-ink"
                >
                <span className="logo-text flex items-center gap-1.5 font-display text-xl leading-tight text-title">
                  <Logo className="size-6" />
                  {APP_NAME}
                </span>
                <span className="relative mt-4 block">
                  <span className="absolute inset-x-[-0.75rem] top-[0.2rem] h-[0.2rem] bg-rail" />
                  <span className="relative flex justify-around">
                    <Hanger onRail className="w-16" />
                    <Hanger onRail className="w-16" />
                  </span>
                </span>
                <span className="mt-4 block rounded-pill bg-accent py-1.5 text-center text-sm font-semibold text-on-accent">
                  Try it on
                </span>
                </span>
              </span>
              <span className={`mt-2.5 block ${look === id ? "font-semibold" : ""}`}>{name}</span>
              <span className="block text-sm">{about}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {chosen.hasNight && (
        <Segmented
          legend="Day or night"
          name="mode"
          className="mt-5"
          value={mode}
          onChange={(next) => saveTheme({ mode: next })}
          options={[
            ["auto", "Match phone"],
            ["light", "Day"],
            ["dark", "Night"],
          ]}
        />
      )}
    </>
  );
}

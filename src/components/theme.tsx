"use client";

import { useEffect, useSyncExternalStore } from "react";
import { APP_NAME } from "@/lib/app";
import { defaultTheme, isCloset, LOOKS, onThemeChange, savedTheme, saveTheme, showTheme, type Look } from "@/lib/theme";
import { Photo } from "./photo";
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
  // The closets are one choice here, and their colours a second one below.
  const cards: { id: Look; name: string; about: string }[] = [
    { id: isCloset(look) ? look : "closet-walnut", name: "Closet", about: "Quiet luxury, in five colours" },
    ...LOOKS.filter((l) => !isCloset(l.id)),
  ];
  return (
    <>
      <fieldset>
        <legend className="sr-only">Theme</legend>
        <div className="grid grid-cols-2 gap-3">
          {cards.map(({ id, name, about }) => (
            <label key={name} className="cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
              <input
                type="radio"
                name="look"
                className="sr-only"
                checked={look === id}
                onChange={() => saveTheme({ look: id })}
              />
              <span className={`block overflow-hidden rounded-corner ${look === id ? "outline-4 outline-offset-2 outline-ink" : "outline outline-line"}`}>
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
      {isCloset(look) && (
        <fieldset className="mt-6">
          <legend className="font-semibold">Closet colour</legend>
          <div className="mt-3 grid grid-cols-5 gap-2.5">
            {LOOKS.filter((l) => isCloset(l.id)).map(({ id, name }) => (
              <label key={id} className="cursor-pointer text-center text-sm leading-tight has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
                <input type="radio" name="closet" className="sr-only" checked={look === id} onChange={() => saveTheme({ look: id })} />
                <Photo
                  src={`/scenes/${id}-small.webp`}
                  alt=""
                  className={`mb-2 aspect-square w-full rounded-corner object-cover ${look === id ? "outline-3 outline-offset-2 outline-ink" : "outline outline-line"}`}
                />
                <span className={look === id ? "font-semibold" : ""}>{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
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

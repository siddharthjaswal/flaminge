"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { askForIdeas } from "@/app/actions";
import { alertBox, primaryButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Segmented } from "@/components/segmented";
import { OCCASIONS, WEATHERS, type Ask, type Occasion, type Weather } from "@/lib/occasions";
import { Busy, HangerRail } from "@/components/loaders";

type Props = {
  last: Ask | null;
  /** The ids of the ideas on show, so new ones can be scrolled to. */
  shown: string;
};

export function AskForm({ last, shown }: Props) {
  const [occasion, setOccasion] = useState<Occasion | null>(last?.occasion ?? null);
  const [weather, setWeather] = useState<Weather>(last?.weather ?? "mild");
  const [note, setNote] = useState(last?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const again = Boolean(shown) && occasion === last?.occasion;

  // On a phone the answer lands below the form, where it's easy to miss.
  const asked = useRef(false);
  useEffect(() => {
    if (!asked.current || pending) return;
    asked.current = false;
    if (!error) document.getElementById("ideas")?.scrollIntoView({ behavior: "smooth" });
  }, [shown, pending, error]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!occasion) return setError("Choose an occasion first.");
        asked.current = true;
        startTransition(async () => setError((await askForIdeas({ occasion, weather, note }))?.error ?? null));
      }}
      className="mt-5"
    >
      <fieldset>
        <legend className="sr-only">Occasion</legend>
        <div className="flex flex-wrap gap-2">
          {OCCASIONS.map(([value, label]) => (
            <label
              key={value}
              className="flex min-h-12 cursor-pointer items-center rounded-pill bg-panel px-5 text-lg has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
            >
              <input
                type="radio"
                name="occasion"
                className="sr-only"
                checked={occasion === value}
                onChange={() => {
                  setOccasion(value);
                  // Yesterday's "dinner at my aunt's" says nothing about today's trip.
                  if (value !== last?.occasion) setNote("");
                  setError(null);
                }}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-[18rem_minmax(0,1fr)_16rem] lg:items-end">
        <div>
          <p aria-hidden className="mb-2 font-semibold">
            Weather
          </p>
          <Segmented legend="Weather" name="weather" value={weather} onChange={setWeather} options={WEATHERS} />
        </div>
        <label className="block">
          <span className="mb-2 block font-semibold">Anything else? (optional)</span>
          <input
            maxLength={140}
            placeholder="Diwali dinner at my aunt's"
            autoComplete="off"
            className={field}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button disabled={pending} className={primaryButton}>
          {pending ? <Busy>Laying out outfits</Busy> : again ? "Show different ones" : "Show me outfits"}
        </button>
      </div>
      {pending && <HangerRail className="mt-12 text-lg">Going through your closet, piece by piece</HangerRail>}
      {error && (
        <p role="alert" className={`mt-4 ${alertBox}`}>
          {error}
        </p>
      )}
    </form>
  );
}

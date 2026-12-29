"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { askForIdeas } from "@/app/actions";
import { alertBox, primaryButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Busy, HangerRail } from "@/components/loaders";
import type { Ask, Occasion, Weather } from "@/lib/occasions";

type Props = {
  occasion: Occasion;
  weather: Weather;
  last: Ask | null;
  /** The ids of the ideas on show, so new ones can be scrolled to. */
  shown: string;
};

/** The AI stylist, for when there's more to say than an occasion. */
export function AskForm({ occasion, weather, last, shown }: Props) {
  const [note, setNote] = useState(last?.occasion === occasion ? last.note : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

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
        asked.current = true;
        startTransition(async () => setError((await askForIdeas({ occasion, weather, note }))?.error ?? null));
      }}
      className="mt-14 border-t border-line pt-8 lg:mt-20"
    >
      <h2 className="text-3xl font-semibold">Something more particular?</h2>
      <p className="mt-2 max-w-lg">Tell the AI stylist about it, and it puts together three outfits from your closet.</p>
      <div className="mt-5 grid max-w-3xl grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <input
          aria-label="About the occasion"
          maxLength={140}
          placeholder="Diwali dinner at my aunt's"
          autoComplete="off"
          className={field}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button disabled={pending} className={primaryButton}>
          {pending ? <Busy>Laying out outfits</Busy> : "Ask the stylist"}
        </button>
      </div>
      {pending && <HangerRail className="mt-12 text-lg">Going through your closet, piece by piece</HangerRail>}
      {error && (
        <p role="alert" className={`mt-4 max-w-3xl ${alertBox}`}>
          {error}
        </p>
      )}
    </form>
  );
}

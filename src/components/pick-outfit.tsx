"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { Busy } from "@/components/loaders";
import { Photo } from "@/components/photo";
import { CATEGORIES } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { toggle } from "@/lib/outfit";

type Props = {
  garments: Garment[];
  picked: string[];
  /** What the button says. */
  save: string;
  onSave: (garmentIds: string[]) => Promise<{ error: string } | null>;
};

/** Their whole closet at once, one tap a piece. Picking a dress takes off the top and bottom. */
export function PickOutfit({ garments, picked, save, onSave }: Props) {
  // Something picked earlier may have left the closet since, or gone back to its owner.
  const [chosen, setChosen] = useState(() => picked.filter((id) => garments.some((g) => g.id === id)));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (!garments.length) {
    return (
      <p>
        Your closet is empty.{" "}
        <Link href="/add" className={quietButton}>
          Add something to wear
        </Link>
      </p>
    );
  }
  return (
    <section aria-label="Pick your outfit">
      <h2 className="text-2xl font-semibold">Pick your outfit</h2>
      {CATEGORIES.map(({ value, plural }) => {
        const pieces = garments.filter((g) => g.category === value);
        if (!pieces.length) return null;
        return (
          <fieldset key={value} className="mt-5 min-w-0">
            <legend className="mb-2 font-semibold">{plural}</legend>
            <div className="relative flex gap-2 overflow-x-auto pb-1">
              {pieces.map((g) => (
                <label
                  key={g.id}
                  className="w-26 shrink-0 cursor-pointer bg-panel p-2 text-center text-sm has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-focus-visible:outline-3 has-focus-visible:-outline-offset-3"
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={chosen.includes(g.id)}
                    onChange={() => setChosen((now) => toggle(garments, now, g.id))}
                  />
                  <Photo
                    src={g.imageUrl}
                    alt=""
                    className={`h-26 w-full ${g.isCutout ? "cloth object-contain" : "object-cover"}`}
                  />
                  <span className="mt-1.5 line-clamp-2 leading-snug">{g.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
      {error && (
        <p role="alert" className={`mt-5 ${alertBox}`}>
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pending || !chosen.length}
        onClick={() => startTransition(async () => setError((await onSave(chosen))?.error ?? null))}
        className={`${primaryButton} mt-6`}
      >
        {pending ? <Busy>Saving your outfit</Busy> : save}
      </button>
    </section>
  );
}

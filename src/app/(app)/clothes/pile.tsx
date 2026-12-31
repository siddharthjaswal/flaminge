"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { tryOutfits } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { Busy } from "@/components/loaders";
import { Photo } from "@/components/photo";
import type { Garment } from "@/lib/closet";
import { MOST_AT_ONCE, outfitProblem, outfitsFrom } from "@/lib/outfit";

type Props = {
  pieces: Garment[];
  made: string[][];
  hasPhoto: boolean;
  onRemove: (id: string) => void;
  onClear: () => void;
};
const same = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** What's been tapped so far, and how many looks it makes. Stays in view while they go on browsing. */
export function Pile({ pieces, made, hasPhoto, onRemove, onClear }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const outfits = outfitsFrom(pieces);
  const kindOf = (id: string) => pieces.find((p) => p.id === id)!.category;
  const tooMany = outfits.length > MOST_AT_ONCE;
  const problem = tooMany
    ? `That makes ${outfits.length} looks. ${MOST_AT_ONCE} at once is the most, so take something off.`
    : outfitProblem(outfits[0].map(kindOf));
  const cost = outfits.filter((outfit) => !made.some((m) => same(m, outfit))).length;
  const looks = outfits.length === 1 ? "Try it on" : `Try on ${outfits.length} looks`;
  return (
    <section
      aria-label="Your pile"
      className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-1 -mx-5 mt-8 border-t border-line bg-ground px-5 pt-3 pb-4 lg:bottom-0 lg:-mx-8 lg:px-8"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-8">
        <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
          {pieces.map((g) => (
            <li key={g.id} className="shrink-0">
              <button
                type="button"
                aria-label={`Take off ${g.name}`}
                onClick={() => onRemove(g.id)}
                className="block size-14 rounded-small bg-panel p-1 -outline-offset-3"
              >
                <Photo
                  src={g.imageUrl}
                  alt=""
                  className={`h-full w-full ${g.isCutout ? "object-contain" : "object-cover"}`}
                />
              </button>
            </li>
          ))}
          <li className="shrink-0">
            <button type="button" onClick={onClear} className={`${quietButton} h-14 px-2`}>
              Clear
            </button>
          </li>
        </ul>
        <div className="lg:w-96">
          {error && (
            <p role="alert" className={`mb-2 ${alertBox}`}>
              {error}
            </p>
          )}
          {hasPhoto ? (
            <button
              type="button"
              disabled={pending || Boolean(problem)}
              onClick={() =>
                startTransition(async () => setError((await tryOutfits(pieces.map((p) => p.id)))?.error ?? null))
              }
              className={primaryButton}
            >
              {pending ? <Busy>Getting dressed</Busy> : looks}
            </button>
          ) : (
            <Link href="/you" className={primaryButton}>
              Add your photo to try these on
            </Link>
          )}
          <p role="status" className="mt-2 text-center text-sm">
            {problem ??
              (cost
                ? `Uses ${cost} AI ${cost === 1 ? "picture" : "pictures"}.`
                : outfits.length === 1
                  ? "You've tried this one on, so it opens for free."
                  : "You've tried these on, so they open for free.")}
          </p>
        </div>
      </div>
    </section>
  );
}

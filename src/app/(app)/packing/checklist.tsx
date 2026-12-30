"use client";

import { useOptimistic, useTransition } from "react";
import { emptySuitcase, tickPacked } from "@/app/actions";
import { quietButton } from "@/components/button";
import { Busy } from "@/components/loaders";
import { FlatLay } from "@/components/flat-lay";
import { Rolling } from "@/components/rolling";
import type { Garment, Suitcase } from "@/lib/closet";
import { PieceGrid } from "./piece-grid";

type Props = { garments: Garment[]; suitcase: Suitcase; onChange: () => void; onEmpty: () => void };

/** Step three: the list, ticked off as things go in. It's kept, so packing can take a few days. */
export function Checklist({ garments, suitcase, onChange, onEmpty }: Props) {
  const [packed, tick] = useOptimistic(suitcase.packed, (now, id: string) => (now.includes(id) ? now.filter((other) => other !== id) : [...now, id]));
  const [, startTick] = useTransition();
  const [emptying, startEmptying] = useTransition();
  const coming = garments.filter((g) => suitcase.garmentIds.includes(g.id));
  const left = coming.filter((g) => !packed.includes(g.id)).length;
  return (
    <section aria-label="Your suitcase">
      <h2 className="mt-6 text-3xl font-semibold">{left ? <><Rolling>{left}</Rolling> to go</> : "All packed"}</h2>
      <p role="status" className="mt-1 text-lg">
        {coming.length - left} of {coming.length} in the suitcase. {left ? "Tap each piece as it goes in." : "Have a lovely time."}
      </p>
      <PieceGrid
        garments={coming}
        on={packed}
        look="packed"
        onToggle={(id) =>
          startTick(async () => {
            const inside = !packed.includes(id);
            tick(id);
            await tickPacked(id, inside);
          })
        }
      />
      {suitcase.looks.length > 0 && (
        <>
          <h2 className="mt-12 text-2xl font-semibold">Your looks</h2>
          <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {suitcase.looks.map((ids) => {
              const worn = ids.flatMap((id) => garments.find((g) => g.id === id) ?? []);
              return (
                <li key={ids.join()}>
                  <FlatLay garments={worn} className="aspect-[4/5] w-full" />
                  <p className="mt-2 leading-snug font-semibold">{worn.map((g) => g.name).join(", ")}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="mt-10 flex flex-wrap gap-x-6">
        <button type="button" onClick={onChange} className={quietButton}>
          Change what&rsquo;s coming
        </button>
        <button
          type="button"
          disabled={emptying}
          onClick={() => {
            if (window.confirm("Empty the suitcase and start again?"))
              startEmptying(async () => {
                await emptySuitcase();
                onEmpty();
              });
          }}
          className={quietButton}
        >
          {emptying ? <Busy>Emptying it</Busy> : "Empty the suitcase"}
        </button>
      </p>
    </section>
  );
}

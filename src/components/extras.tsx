"use client";

import type { Garment } from "@/lib/closet";
import { MOST_EXTRAS } from "@/lib/outfit";
import { Cloth } from "./cloth";

/** Accessories on a shelf. Unlike the rails, more than one can be picked, by tapping. */
export function Extras({ garments, chosen, onToggle }: { garments: Garment[]; chosen: string[]; onToggle: (id: string) => void }) {
  return (
    <section aria-label="Accessories" className="rails min-w-0">
      <h2 className="flex min-h-11 flex-wrap items-center gap-x-3 px-5 lg:px-0">
        <span className="text-lg font-semibold">Accessories</span>
        <span className="text-sm">Tap up to {MOST_EXTRAS}</span>
      </h2>
      <div className="relative [--shoe:5.5rem]">
        <div aria-hidden className="absolute inset-x-0 top-[calc(0.5rem+var(--shoe))] h-1 bg-rail" />
        <ul className="relative flex items-start overflow-x-auto px-3 pt-2 pb-3 lg:px-0">
          {garments.map((g, i) => {
            const on = chosen.includes(g.id);
            return (
              <li key={g.id} className="w-30 shrink-0">
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={g.name}
                  onClick={() => onToggle(g.id)}
                  className="w-full px-2 -outline-offset-2"
                >
                  <Cloth garment={g} eager={i < 8} />
                  <span aria-hidden className="mt-3 block text-sm">
                    <span
                      className={`inline-block max-w-full rounded-pill px-3 py-1 align-top leading-snug text-balance ${on ? "bg-pick font-semibold text-on-pick" : ""}`}
                    >
                      {g.name}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

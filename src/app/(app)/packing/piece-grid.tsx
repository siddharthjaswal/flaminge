"use client";

import { Photo } from "@/components/photo";
import { CATEGORIES } from "@/lib/categories";
import type { Garment } from "@/lib/closet";

type Props = { garments: Garment[]; on: string[]; onToggle: (id: string) => void; /** Picked ones light up. Packed ones step back. */ look: "picked" | "packed" };

/** Clothes by kind, each one a tick box. */
export function PieceGrid({ garments, on, onToggle, look }: Props) {
  return CATEGORIES.map(({ value, plural }) => {
    const kind = garments.filter((g) => g.category === value);
    if (!kind.length) return null;
    return (
      <fieldset key={value} className="mt-6 min-w-0">
        <legend className="mb-2 font-semibold">{plural}</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
          {kind.map((g) => {
            const checked = on.includes(g.id);
            return (
              <label
                key={g.id}
                className={`block cursor-pointer text-sm has-focus-visible:outline-3 has-focus-visible:outline-offset-2 ${look === "packed" && checked ? "opacity-45" : ""}`}
              >
                <input type="checkbox" className="sr-only" checked={checked} onChange={() => onToggle(g.id)} />
                <span className={`relative block aspect-square p-2 ${look === "picked" && checked ? "rounded-corner bg-pick" : "bg-panel"}`}>
                  <Photo src={g.imageUrl} alt="" className={`h-full w-full ${g.isCutout ? "cloth object-contain" : "object-cover"}`} />
                  {checked && (
                    <svg viewBox="0 0 24 24" className="absolute top-1.5 right-1.5 size-6" aria-hidden fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="11" className="fill-ink" />
                      <path d="m7.5 12.5 3 3 6-6.5" className="stroke-ground" />
                    </svg>
                  )}
                </span>
                <span className={`mt-1.5 block leading-snug ${checked ? (look === "packed" ? "line-through" : "font-semibold") : ""}`}>{g.name}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  });
}

/** Stays in reach however long the page gets. */
export const stickyBar =
  "sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-1 -mx-5 mt-8 border-t border-line bg-ground px-5 pt-3 pb-4 lg:bottom-0 lg:-mx-8 lg:px-8";

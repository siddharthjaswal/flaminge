"use client";

import { useEffectEvent, useLayoutEffect, useRef } from "react";
import type { Garment } from "@/lib/data";
import { Hanger } from "./hanger";
import { Photo } from "./photo";

type Props = {
  label: string;
  garments: Garment[];
  /** Where the empty hanger goes. First means nothing is picked until the person slides. */
  emptyHanger: "first" | "last";
  selected: string | null;
  onSelect: (id: string | null) => void;
};

/** A clothes rail. Whatever hangs in the middle is what you're wearing. */
export function Rail({ label, garments, emptyHanger, selected, onSelect }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  /** The item a tap is sliding towards. Items passed on the way there must not be picked. */
  const target = useRef<number | null>(null);
  const items: (Garment | null)[] = emptyHanger === "first" ? [null, ...garments] : [...garments, null];

  function slideTo(index: number, behavior: ScrollBehavior) {
    const el = scroller.current;
    const item = el?.children[index] as HTMLElement | undefined;
    if (el && item) el.scrollTo({ left: item.offsetLeft + item.offsetWidth / 2 - el.clientWidth / 2, behavior });
  }

  // Next.js hides visited pages instead of removing them, and hiding resets the scroll position.
  // This runs each time the page is shown, so the outfit is still there when you come back.
  const showSelected = useEffectEvent(() =>
    slideTo(
      items.findIndex((g) => (g?.id ?? null) === selected),
      "instant",
    ),
  );
  useLayoutEffect(() => {
    showSelected();
    return () => cancelAnimationFrame(frame.current);
  }, []);

  function pickCentre() {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = scroller.current;
      if (!el?.clientWidth) return; // Hidden, so positions mean nothing.
      const middle = el.getBoundingClientRect().left + el.clientWidth / 2;
      let best = 0;
      let bestDistance = Infinity;
      [...el.children].forEach((child, i) => {
        const box = child.getBoundingClientRect();
        const distance = Math.abs(box.left + box.width / 2 - middle);
        if (distance < bestDistance) [best, bestDistance] = [i, distance];
      });
      if (target.current !== null && target.current !== best) return;
      target.current = null;
      onSelect(items[best]?.id ?? null);
    });
  }

  return (
    <section aria-label={label} className="relative">
      <div aria-hidden className="absolute inset-x-0 top-3 h-2 bg-ink" />
      <div
        ref={scroller}
        role="radiogroup"
        aria-label={label}
        onScroll={pickCentre}
        onPointerDown={() => (target.current = null)}
        onWheel={() => (target.current = null)}
        className="rail relative flex items-start snap-x snap-mandatory overflow-x-auto pt-2 pb-3"
      >
        {items.map((garment, i) => {
          const on = selected === (garment?.id ?? null);
          return (
            <button
              key={garment?.id ?? "none"}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={garment?.name ?? "Nothing"}
              onClick={() => {
                target.current = i;
                onSelect(garment?.id ?? null);
                slideTo(i, "smooth");
              }}
              className={`w-(--card) shrink-0 snap-center px-2 -outline-offset-2 transition duration-200 ${on ? "" : "scale-[.84] opacity-55"}`}
              style={{ transformOrigin: "50% 0.6rem" }}
            >
              <Hanger className="mx-auto w-24" />
              {garment ? (
                <span className="cutout relative -mt-1 block bg-white p-2">
                  <Photo src={garment.imageUrl} alt="" className="aspect-[4/5] w-full object-cover" />
                </span>
              ) : (
                <span className="block pt-3 text-center">Nothing</span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

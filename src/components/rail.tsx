"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { Garment } from "@/lib/closet";
import { Hanger } from "./hanger";
import { Photo } from "./photo";

type Props = {
  label: string;
  garments: Garment[];
  /** Where the "Nothing" hanger goes. First means nothing is picked until the person slides. */
  emptyHanger: "first" | "last" | "none";
  /** Photos need a white card behind them. Cut-outs hang straight from the hanger. */
  framed?: boolean;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

/**
 * A clothes rail. On phones, whatever hangs in the middle is what you're wearing.
 * On wide screens the whole rail is visible, and you pick by clicking.
 */
export function Rail({ label, garments, emptyHanger, framed = true, selected, onSelect }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  /** The item a tap is sliding towards. Items passed on the way there must not be picked. */
  const target = useRef<number | null>(null);
  const items: (Garment | null)[] = [
    ...(emptyHanger === "first" ? [null] : []),
    ...garments,
    ...(emptyHanger === "last" ? [null] : []),
  ];

  const picksByCentre = (el: HTMLElement) => getComputedStyle(el).scrollSnapType !== "none";

  function slideTo(index: number, behavior: ScrollBehavior) {
    const el = scroller.current;
    const item = el?.children[index] as HTMLElement | undefined;
    if (!el || !item) return;
    if (
      picksByCentre(el) ||
      item.offsetLeft < el.scrollLeft ||
      item.offsetLeft + item.offsetWidth > el.scrollLeft + el.clientWidth
    )
      el.scrollTo({ left: item.offsetLeft + item.offsetWidth / 2 - el.clientWidth / 2, behavior });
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

  // Arrows for people with a mouse, only when some of the rail is out of sight.
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setOverflows(el.scrollWidth > el.clientWidth + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const page = (direction: 1 | -1) =>
    scroller.current?.scrollBy({ left: direction * scroller.current.clientWidth * 0.8, behavior: "smooth" });

  function pickCentre() {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = scroller.current;
      if (!el?.clientWidth || !picksByCentre(el)) return; // Zero width means hidden, so positions mean nothing.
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
    <section aria-label={label}>
      <div className="hidden min-h-11 items-center justify-between lg:flex">
        <h2 className="text-lg font-semibold">{label}</h2>
        {overflows && (
          <div className="flex">
            <Arrow label={`Earlier ${label.toLowerCase()}`} d="m14 6-6 6 6 6" onClick={() => page(-1)} />
            <Arrow label={`More ${label.toLowerCase()}`} d="m10 6 6 6-6 6" onClick={() => page(1)} />
          </div>
        )}
      </div>
      <div className="relative">
        <div aria-hidden className="absolute inset-x-0 top-3 h-1 bg-rail" />
        <div
          ref={scroller}
          role="radiogroup"
          aria-label={label}
          onScroll={pickCentre}
          onPointerDown={() => (target.current = null)}
          onWheel={() => (target.current = null)}
          className="rail relative flex items-start overflow-x-auto pt-2 pb-3"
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
                className={`w-(--slot) shrink-0 snap-center px-2 -outline-offset-2 transition duration-200 ${on ? "" : "scale-[.84] opacity-60 lg:scale-100 lg:opacity-100"}`}
                style={{ transformOrigin: "50% 0.6rem" }}
              >
                <Hanger className="mx-auto w-20" />
                {garment ? (
                  <>
                    <span
                      className={`relative -mt-1 block ${framed ? "bg-card p-1.5" : ""} ${framed && on ? "lg:outline-2 lg:outline-offset-2 lg:outline-ink" : ""}`}
                    >
                      <Photo src={garment.imageUrl} alt="" className="aspect-[4/5] w-full object-cover" />
                    </span>
                    <span
                      aria-hidden
                      className={`mt-2.5 hidden truncate text-sm lg:block ${on ? "font-semibold" : ""}`}
                    >
                      {garment.name}
                    </span>
                  </>
                ) : (
                  <span
                    className={`block pt-3 text-center ${on ? "lg:font-semibold lg:underline lg:underline-offset-4" : ""}`}
                  >
                    Nothing
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Arrow({ label, d, onClick }: { label: string; d: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid size-11 place-items-center">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d={d} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

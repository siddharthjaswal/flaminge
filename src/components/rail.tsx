"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { onShelf } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { Cloth } from "./cloth";
import { Hanger } from "./hanger";

type Props = {
  label: string;
  garments: Garment[];
  /** Where the "Nothing" hanger goes. First means nothing is picked until the person slides. */
  emptyHanger: "first" | "last" | "none";
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** For a page with something more important to load first. */
  quietly?: boolean;
};

/**
 * A clothes rail. On phones, whatever hangs in the middle is what you're wearing.
 * On wide screens the whole rail is visible, and you pick by clicking.
 */
export function Rail({ label, garments, emptyHanger, selected, onSelect, quietly }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  /** The item a tap is sliding towards. Items passed on the way there must not be picked. */
  const target = useRef<number | null>(null);
  const items: (Garment | null)[] = [
    ...(emptyHanger === "first" ? [null] : []),
    ...garments,
    ...(emptyHanger === "last" ? [null] : []),
  ];

  // Shoes stand on a shelf. Everything else hangs.
  const shelf = Boolean(garments[0] && onShelf(garments[0].category));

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

  /**
   * What this rail picked by itself and hasn't seen come back yet. A fast flick passes several before the first is
   * drawn. Anything else came from outside, and has to be brought to the middle.
   */
  const own = useRef([selected]);
  const follow = useEffectEvent(() => {
    if (own.current.at(-1) === selected) {
      own.current = [selected];
      return;
    }
    const seen = own.current.indexOf(selected);
    own.current = seen < 0 ? [selected] : own.current.slice(seen);
    if (seen >= 0) return;
    const index = items.findIndex((g) => (g?.id ?? null) === selected);
    target.current = index;
    slideTo(index, "smooth");
  });
  // After every render: several quick picks can end up where they began, and "selected" never changes.
  useEffect(() => follow());
  const pick = (id: string | null) => {
    if (own.current.at(-1) !== id) own.current.push(id);
    onSelect(id);
  };

  function choose(index: number) {
    target.current = index;
    pick(items[index]?.id ?? null);
    (scroller.current?.children[index] as HTMLElement | undefined)?.focus({ preventScroll: true });
    slideTo(index, "smooth");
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
      pick(items[best]?.id ?? null);
    });
  }

  return (
    <section aria-label={label} className="rails">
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
        <div
          aria-hidden
          className={`absolute inset-x-0 h-1 bg-rail ${shelf ? "top-[calc(0.5rem+var(--shoe))]" : "top-3"}`}
        />
        <div
          ref={scroller}
          role="radiogroup"
          aria-label={label}
          onScroll={pickCentre}
          onPointerDown={() => (target.current = null)}
          onWheel={() => (target.current = null)}
          onKeyDown={(e) => {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            const now = items.findIndex((g) => (g?.id ?? null) === selected);
            const next = { ArrowRight: now + 1, ArrowDown: now + 1, ArrowLeft: now - 1, ArrowUp: now - 1, Home: 0, End: items.length - 1 }[e.key];
            if (next === undefined) return;
            e.preventDefault();
            choose(Math.min(items.length - 1, Math.max(0, next)));
          }}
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
                // One stop for the whole rail, like any set of radio buttons. The arrow keys move along it.
                tabIndex={on || (i === 0 && !items.some((g) => (g?.id ?? null) === selected)) ? 0 : -1}
                onClick={() => choose(i)}
                className={`w-(--slot) shrink-0 snap-center px-2 -outline-offset-2 transition duration-200 ${on ? "" : "scale-[.84] opacity-60 lg:scale-100 lg:opacity-100"}`}
                style={{ transformOrigin: shelf ? "50% var(--shoe)" : "50% 0.375rem" }}
              >
                {garment ? (
                  <Cloth garment={garment} onRail eager={i < 8 && (quietly ? "quietly" : true)} />
                ) : shelf ? (
                  <span className="block h-(--shoe)" />
                ) : (
                  <Hanger onRail className="mx-auto w-20" />
                )}
                <span aria-hidden className={`mt-3 text-sm ${garment ? "hidden lg:block" : "block"}`}>
                  <span
                    className={`inline-block max-w-full rounded-pill px-3 py-1 align-top leading-snug text-balance ${on ? "bg-pick font-semibold text-on-pick" : ""}`}
                  >
                    {garment?.name ?? "Nothing"}
                  </span>
                  {garment?.detail && <span className="block truncate px-1">{garment.detail}</span>}
                  {garment?.brand && <span className="block truncate px-1">{garment.brand}</span>}
                </span>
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

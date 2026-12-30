"use client";

import { useRef, useState, useTransition } from "react";
import { planDays } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { FlatLay } from "@/components/flat-lay";
import { Busy } from "@/components/loaders";
import { Segmented } from "@/components/segmented";
import type { Garment } from "@/lib/closet";
import type { Occasion } from "@/lib/occasions";
import { coversYou } from "@/lib/outfit";
import type { Day, Entry } from "@/lib/style/diary";
import type { StylePiece } from "@/lib/style/score";
import type { Taste } from "@/lib/style/taste";
import { emptyDays, isWeekend, planDay, planWeek, type Planned } from "@/lib/style/week";
import { useWeather } from "@/lib/weather";

type Props = { today: Day; entries: Entry[]; garments: Garment[]; pieces: StylePiece[]; taste: Taste };
const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" });

/** A week of outfits in one go, to change and then keep. Nothing goes in the diary until they say so. */
export function WeekAhead({ today, entries, garments, pieces, taste }: Props) {
  const weather = useWeather();
  const [weekdays, setWeekdays] = useState<Occasion>("work");
  const [plan, setPlan] = useState<Planned[] | null>(null);
  /** What each day has been offered already, so swapping keeps finding something new. */
  const [offered, setOffered] = useState<Record<Day, string[][]>>({});
  const [ranOut, setRanOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** For people who can't see the pictures change. */
  const [said, setSaid] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  // The button that was pressed is about to go, so the keyboard needs somewhere to be.
  const toHeading = () => heading.current?.focus({ preventScroll: true });
  const [pending, startTransition] = useTransition();
  const days = emptyDays(today, entries);
  if (!days.length || !coversYou(pieces.map((p) => p.category))) return null;

  const closet = { pieces, weather, taste, entries };
  const occasionFor = (occasion: Occasion) => (day: Day) => (isWeekend(day) ? "everyday" : occasion);
  const start = (occasion: Occasion) => {
    setError(null);
    setOffered({});
    const next = planWeek(days, occasionFor(occasion), closet);
    setRanOut(next.length < days.length);
    setPlan(next);
    setSaid(`${next.length} outfits picked.`);
    toHeading();
  };
  const swap = (now: Planned) => {
    const others = plan!.filter((p) => p !== now);
    const before = [...(offered[now.day] ?? []), now.ids];
    // Once everything has been offered, it goes round again.
    const fresh = planDay(now.day, occasionFor(weekdays)(now.day), closet, others, before);
    const next = fresh ?? planDay(now.day, occasionFor(weekdays)(now.day), closet, others, [now.ids]);
    if (!next) return setSaid("There's nothing else in your closet for that day.");
    setSaid(`Now ${next.ids.map((id) => pieces.find((p) => p.id === id)?.name).join(", ")}.`);
    setOffered((o) => ({ ...o, [now.day]: fresh ? before : [now.ids] }));
    setPlan(plan!.map((p) => (p === now ? next : p)));
  };
  // Left open while they were elsewhere, a day may have been filled in, or a piece may have gone.
  const open = plan?.filter((p) => days.includes(p.day) && p.ids.every((id) => pieces.some((own) => own.id === id))) ?? null;

  return (
    <section className="mt-14 border-t border-line pt-8">
      <h2 ref={heading} tabIndex={-1} className="text-3xl font-semibold outline-none">
        The week ahead
      </h2>
      <p role="status" className="sr-only">
        {said}
      </p>
      <p className="mt-2 max-w-lg">
        {open
          ? "Swap what you don't fancy, then keep the rest."
          : `${days.length === 1 ? "One day has" : `${days.length} days have`} nothing planned. We'll pick outfits for ${days.length === 1 ? "it" : "them"}, without repeating yourself.`}
      </p>
      <Segmented
        legend="Weekdays are for"
        name="weekdays"
        className="mt-4 max-w-sm"
        value={weekdays}
        onChange={(value) => {
          setWeekdays(value);
          if (plan) start(value);
        }}
        options={[
          ["work", "Work week"],
          ["everyday", "Week off"],
        ]}
      />
      {error && (
        <p role="alert" className={`mt-4 max-w-md ${alertBox}`}>
          {error}
        </p>
      )}
      {!open ? (
        <button type="button" onClick={() => start(weekdays)} className={`${primaryButton} mt-4 max-w-sm`}>
          Plan my week
        </button>
      ) : (
        <>
          {ranOut && <p className="mt-4">Your closet runs out before the week does.</p>}
          <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-7">
            {open.map((p) => (
              <li key={p.day}>
                <p className="mb-1.5 font-semibold">{p.day === today ? "Today" : DAY.format(new Date(`${p.day}T12:00:00Z`))}</p>
                <FlatLay garments={p.ids.flatMap((id) => garments.find((g) => g.id === id) ?? [])} className="aspect-[4/5] w-full" />
                <p className="flex flex-wrap gap-x-4">
                  <button type="button" aria-label={`Swap ${DAY.format(new Date(`${p.day}T12:00:00Z`))}`} disabled={pending} onClick={() => swap(p)} className={quietButton}>
                    Swap
                  </button>
                  <button
                    type="button"
                    aria-label={`Leave out ${DAY.format(new Date(`${p.day}T12:00:00Z`))}`}
                    disabled={pending}
                    onClick={() => {
                      setPlan(plan!.filter((q) => q !== p));
                      setSaid("Left out.");
                      toHeading();
                    }}
                    className={quietButton}
                  >
                    Leave out
                  </button>
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
            {open.length > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const problem = await planDays(open);
                    setError(problem?.error ?? null);
                    // What did fit is in the diary now, and the rest starts afresh.
                    setPlan(null);
                    setSaid(problem ? "" : "They're in your diary.");
                    toHeading();
                  })
                }
                className={`${primaryButton} max-w-sm`}
              >
                {pending ? <Busy>Writing it down</Busy> : "Put these in my diary"}
              </button>
            )}
            <button type="button" disabled={pending} onClick={() => {
                setPlan(null);
                setSaid("");
                toHeading();
              }} className={quietButton}>
              Never mind
            </button>
          </div>
        </>
      )}
    </section>
  );
}

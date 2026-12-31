"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { unwear, wear } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { FlatLay } from "@/components/flat-lay";
import { Busy } from "@/components/loaders";
import { Loading } from "@/components/logo";
import { Photo } from "@/components/photo";
import { Scene } from "@/components/scene";
import { useToday } from "@/components/use-today";
import type { Garment } from "@/lib/closet";
import { OCCASIONS, type Occasion } from "@/lib/occasions";
import { addDays, addMonths, costPerWear, daysBetween, lastWorn, monthGrid, sameDate, timesWorn, type Day, type Entry } from "@/lib/style/diary";
import { topPicks } from "@/lib/style/picks";
import type { StylePiece } from "@/lib/style/score";
import { learn, type Opinions, type Taste } from "@/lib/style/taste";
import { useWeather } from "@/lib/weather";
import { WeekAhead } from "./week-ahead";

type LookPicture = { id: string; thumbUrl: string; imageUrl: string; isCutout: boolean };
type Props = { entries: Entry[]; garments: Garment[]; /** Everything the diary mentions, some of it no longer in the closet. */ noted: Garment[]; looks: LookPicture[]; pieces: StylePiece[]; opinions: Opinions };

const at = (day: Day) => new Date(`${day}T12:00:00Z`);
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const LONG = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const GONE = "Something that has left your closet";
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function DiaryBoard(props: Props) {
  const today = useToday();
  // Only the browser knows what day it is where they are.
  return today ? <Board {...props} today={today} /> : <Loading label="Turning the pages" />;
}

function Board({ entries, garments, noted, looks, pieces, opinions, today }: Props & { today: Day }) {
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(today);
  const panel = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  const taste = useMemo(() => learn(pieces, opinions), [pieces, opinions]);
  useEffect(() => {
    if (moved.current) selected.current?.focus();
    moved.current = false;
  }, [day, month]);
  const piecesOf = (entry: Entry) => entry.garmentIds.flatMap((id) => noted.find((g) => g.id === id) ?? []);
  const on = (d: Day) => entries.filter((entry) => entry.day === d);
  return (
    <>
      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14">
        <section aria-label="Month">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">{MONTH.format(at(month))}</h2>
            <div className="flex">
              <Turn label="Earlier month" d="m14 6-6 6 6 6" onClick={() => setMonth(addMonths(month, -1))} />
              <Turn label="Later month" d="m10 6 6 6-6 6" onClick={() => setMonth(addMonths(month, 1))} />
            </div>
          </div>
          <table className="mt-3 w-full table-fixed border-separate border-spacing-1 lg:border-spacing-1.5">
            <thead>
              <tr>
                {WEEKDAYS.map((name) => (
                  <th key={name} scope="col" className="pb-1 text-sm font-normal">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody
              onKeyDown={(e) => {
                if (e.altKey || e.ctrlKey || e.metaKey) return;
                // From the day the keyboard is on. After turning the month, that isn't the one that's picked.
                const day = (e.target as HTMLElement).dataset.day;
                if (!day) return;
                const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
                const next = by ? addDays(day, by) : e.key === "PageUp" ? sameDate(day, -1) : e.key === "PageDown" ? sameDate(day, 1) : null;
                if (!next) return;
                e.preventDefault();
                setDay(next);
                setMonth(next);
                moved.current = true;
              }}
            >
              {monthGrid(month).map((week) => (
                <tr key={week[0]}>
                  {week.map((d) => {
                    const [first, ...rest] = on(d);
                    const outside = d.slice(0, 7) !== month.slice(0, 7);
                    return (
                      <td key={d} className="p-0">
                        <button
                          type="button"
                          ref={d === day ? selected : undefined}
                          data-day={d}
                          // One stop for the month. The arrow keys go from day to day.
                          tabIndex={d === (monthGrid(month).flat().includes(day) ? day : month.slice(0, 8) + "01") ? 0 : -1}
                          aria-pressed={d === day}
                          aria-label={`${LONG.format(at(d))}${first ? `, ${first.day > today ? "planned" : "worn"}: ${piecesOf(first).map((g) => g.name).join(", ") || GONE}` : ""}`}
                          onClick={() => {
                            setDay(d);
                            // On a phone the day opens below the month, out of sight.
                            if (!matchMedia("(width >= 64rem)").matches) panel.current?.scrollIntoView({ behavior: "smooth" });
                          }}
                          className={`relative block aspect-[4/5] w-full overflow-hidden rounded-small bg-panel ${outside ? "opacity-70" : ""} ${d === day ? "outline-3 outline-title" : ""}`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 grid h-5 min-w-5 place-items-center rounded-pill px-1 text-xs lg:h-6 lg:min-w-6 lg:text-sm ${d === today ? "bg-pick font-semibold text-on-pick" : ""}`}
                          >
                            {Number(d.slice(8))}
                          </span>
                          {first && (
                            <span className="absolute inset-x-0.5 top-5 bottom-0.5 block lg:top-6">
                              <Thumb entry={first} garments={piecesOf(first)} looks={looks} />
                            </span>
                          )}
                          {rest.length > 0 && (
                            <span className="absolute right-1 bottom-1 rounded-small bg-panel px-1 text-xs font-semibold">+{rest.length}</span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <div ref={panel} className="min-w-0 scroll-mt-4">
          <DayPanel key={day} {...{ day, today, garments, noted, looks, pieces, taste, entries }} worn={on(day)} />
        </div>
      </div>
      <WeekAhead {...{ today, entries, garments, pieces, taste }} />
      <Habits {...{ entries, garments, today }} />
    </>
  );
}

function Turn({ label, d, onClick }: { label: string; d: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid size-11 place-items-center">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d={d} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

function Thumb({ entry, garments, looks }: { entry: Entry; garments: Garment[]; looks: LookPicture[] }) {
  const look = looks.find((l) => l.id === entry.lookId);
  if (look) return <Photo src={look.thumbUrl} alt="" className={`h-full w-full ${look.isCutout ? "object-contain" : "object-cover"}`} />;
  return <FlatLay garments={garments} className="h-full w-full" />;
}

const relative = (day: Day, today: Day) =>
  ({ "-1": "Yesterday", "0": "Today", "1": "Tomorrow" })[String(daysBetween(today, day))] ?? LONG.format(at(day));

type PanelProps = { day: Day; today: Day; worn: Entry[]; garments: Garment[]; noted: Garment[]; looks: LookPicture[]; pieces: StylePiece[]; taste: Taste; entries: Entry[] };

/** One day: what's in it, and a few outfits that would suit it. */
function DayPanel({ day, today, worn, garments, noted, looks, pieces, taste, entries }: PanelProps) {
  const [occasion, setOccasion] = useState<Occasion>("everyday");
  const weather = useWeather();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ahead = day > today;
  const wornDaysAgo = useMemo(() => {
    // Counts the days on both sides, so tomorrow's shirt isn't suggested for the day after.
    const near = entries.map((e) => (e.day > day ? { ...e, day: addDays(day, -daysBetween(day, e.day)) } : e));
    return lastWorn(near, day);
  }, [entries, day]);
  const picks = useMemo(
    () => topPicks(pieces, { occasion, weather, wornDaysAgo, taste }, 3, worn.map((w) => w.garmentIds)),
    [pieces, occasion, weather, wornDaysAgo, taste, worn],
  );
  return (
    <section aria-label={relative(day, today)} className="min-w-0">
      <h2 className="text-3xl font-semibold">{relative(day, today)}</h2>
      {worn.map((entry) => {
        const pieces = entry.garmentIds.flatMap((id) => noted.find((g) => g.id === id) ?? []);
        const look = looks.find((l) => l.id === entry.lookId);
        return (
          <article key={entry.id} className="mt-5">
            {look ? (
              <Link href={`/looks/${look.id}`} aria-label="Open this look" className="block">
                <Scene src={look.imageUrl} alt="" isCutout={look.isCutout} className="aspect-[4/5] w-full" />
              </Link>
            ) : (
              <FlatLay garments={pieces} className="aspect-[4/5] w-full" />
            )}
            <p className="mt-3 font-semibold">{pieces.map((g) => g.name).join(", ") || GONE}</p>
            <button
              type="button"
              disabled={pending}
              onClick={() => startTransition(() => unwear(entry.id))}
              className={quietButton}
            >
              {ahead ? "Take it off the plan" : "I didn't wear this"}
            </button>
          </article>
        );
      })}

      {picks.length > 0 || occasion !== "everyday" ? (
        <div className="mt-6">
          <label className="flex items-center justify-between gap-4">
            <span className="text-xl font-semibold">{worn.length ? "Something else" : ahead ? "Ideas" : "Was it one of these?"}</span>
            <select
              value={occasion}
              onChange={(e) => setOccasion(e.target.value as Occasion)}
              className="picker min-h-11 appearance-none bg-panel bg-no-repeat pr-9 pl-4"
            >
              {OCCASIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {!picks.length && <p className="mt-4">Nothing in your closet is quite right for this one yet.</p>}
          <ul className="mt-4 grid grid-cols-3 gap-2">
            {picks.map((pick) => (
              <li key={pick.ids.join()}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => startTransition(async () => setError((await wear(pick.ids, day, null))?.error ?? null))}
                  className="block w-full text-left disabled:opacity-60"
                >
                  <FlatLay garments={pick.ids.flatMap((id) => garments.find((g) => g.id === id) ?? [])} className="aspect-[3/4] w-full" />
                  <span className="mt-2 block text-sm font-semibold">{pick.title}</span>
                  <span className="block text-sm underline decoration-1 underline-offset-4">{ahead ? "Plan it" : "Wore it"}</span>
                </button>
              </li>
            ))}
          </ul>
          {pending && (
            <p className="mt-3">
              <Busy>Writing it down</Busy>
            </p>
          )}
        </div>
      ) : (
        !worn.length && (
          <div className="mt-5">
            <p className="mb-6">Add a few tops and bottoms, and you can plan your days here.</p>
            <Link href="/add" className={primaryButton}>
              Add clothes
            </Link>
          </div>
        )
      )}
      {error && (
        <p role="alert" className={`mt-4 ${alertBox}`}>
          {error}
        </p>
      )}
      <p className="mt-6">
        <Link href="/clothes" className={`${quietButton} inline-flex items-center`}>
          Pick the pieces yourself
        </Link>
      </p>
    </section>
  );
}

/** What gets worn and what doesn't. Waits until there's enough to say something true. */
function Habits({ entries, garments, today }: { entries: Entry[]; garments: Garment[]; today: Day }) {
  const times = timesWorn(entries, today);
  const last = lastWorn(entries, today);
  const days = new Set(entries.filter((e) => e.day <= today).map((e) => e.day)).size;
  if (days < 3) return null;
  const favourites = garments.filter((g) => times[g.id] > 1).sort((a, b) => times[b.id] - times[a.id]).slice(0, 6);
  const waiting = garments.filter((g) => (last[g.id] ?? Infinity) > 30).slice(-6);
  return (
    <div className="mt-14 grid grid-cols-1 gap-12 border-t border-line pt-8 lg:grid-cols-2">
      {favourites.length > 0 && (
        <Row title="Worn the most" garments={favourites} say={(g) => [`${times[g.id]} times`, costPerWear(g.price, times[g.id])].filter(Boolean).join(", ")} />
      )}
      {waiting.length > 0 && (
        <Row title="Waiting for a turn" garments={waiting} say={(g) => (g.id in last ? `${last[g.id]} days ago` : "Not worn yet")} href={(g) => `/?wear=${g.id}`} />
      )}
    </div>
  );
}

function Row({ title, garments, say, href = (g) => `/clothes/${g.id}` }: { title: string; garments: Garment[]; say: (g: Garment) => string; href?: (g: Garment) => string }) {
  return (
    <section>
      <h2 className="text-2xl font-semibold">{title}</h2>
      <ul className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5">
        {garments.map((g) => (
          <li key={g.id} className="min-w-0">
            <Link href={href(g)} className="block">
              <span className="block aspect-square bg-panel p-3">
                <Photo src={g.imageUrl} alt="" className={`h-full w-full ${g.isCutout ? "cloth object-contain" : "object-cover"}`} />
              </span>
              <span className="mt-2 block leading-snug font-semibold">{g.name}</span>
              <span className="block text-sm">{say(g)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { savePick, takeBackNo, turnDown } from "@/app/actions";
import { quietButton } from "@/components/button";
import { Segmented } from "@/components/segmented";
import { useToday } from "@/components/use-today";
import type { Garment, Look } from "@/lib/closet";
import { OCCASIONS, WEATHERS, type Ask, type Occasion, type Weather } from "@/lib/occasions";
import { setQuickPreview, useQuickPreview } from "@/lib/quick-preview";
import { saveWeather, useWeather } from "@/lib/weather";
import { lastWorn, type Entry } from "@/lib/style/diary";
import { topPicks } from "@/lib/style/picks";
import type { StylePiece } from "@/lib/style/score";
import { learn, type Opinions } from "@/lib/style/taste";
import { AskForm } from "./ask-form";
import { IdeaCard } from "./idea-card";

type Props = {
  pieces: StylePiece[];
  garments: Garment[];
  /** Looks in the photo they use now, so a pick already tried on shows them wearing it. */
  looks: Look[];
  hasPhoto: boolean;
  bodyUrl: string | null;
  last: Ask | null;
  shown: string;
  diary: Entry[];
  opinions: Opinions;
  hasStylist: boolean;
  /** Ideas from the stylist, and saved ones. */
  children: ReactNode;
};
const HOW_MANY = 6;
const same = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** Outfits from their own closet that change as they tap. Worked out right here in the browser, for free. */
export function PicksBoard({ pieces, garments, looks, hasPhoto, bodyUrl, last, shown, diary, opinions, hasStylist, children }: Props) {
  const today = useToday();
  const preview = useQuickPreview();
  // As it was when these were picked: noting one as worn shouldn't whisk it away.
  const [known, setKnown] = useState(diary);
  const wornDaysAgo = useMemo(() => (today ? lastWorn(known, today) : {}), [known, today]);
  const [knownTaste, setKnownTaste] = useState(opinions);
  const [refused, setRefused] = useState<{ id: string | null; ids: string[] }[]>([]);
  const taste = useMemo(() => learn(pieces, knownTaste, refused.map((r) => r.ids)), [pieces, knownTaste, refused]);
  const [said, setSaid] = useState<string | null>(null);
  const [undoing, startUndo] = useTransition();
  const undo = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // The card that had the focus is gone, so it goes to the way back.
  useEffect(() => {
    if (said) undo.current?.focus({ preventScroll: true });
  }, [said]);
  // Next.js keeps this page while they're elsewhere. The way back is only for just now.
  useLayoutEffect(() => () => setSaid(null), []);
  const [occasion, setOccasion] = useState<Occasion>(last?.occasion ?? "everyday");
  const weather = useWeather();
  /** What has been shown for this choice so far. Asking for others starts again once everything good has had its turn. */
  const [seen, setSeen] = useState<string[][]>([]);
  const picks = useMemo(
    () => topPicks(pieces, { occasion, weather, wornDaysAgo, taste }, HOW_MANY, seen),
    [pieces, occasion, weather, wornDaysAgo, taste, seen],
  );
  const more = useMemo(
    () => topPicks(pieces, { occasion, weather, wornDaysAgo, taste }, 1, [...seen, ...picks.map((p) => p.ids)]).length > 0,
    [pieces, occasion, weather, wornDaysAgo, taste, seen, picks],
  );
  const choose = (next: { occasion?: Occasion; weather?: Weather }) => {
    if (next.occasion) setOccasion(next.occasion);
    if (next.weather) saveWeather(next.weather);
    setSeen([]);
    setSaid(null);
    setKnown(diary);
    setKnownTaste(opinions);
    setRefused([]);
  };

  return (
    <>
      <fieldset className="mt-5 min-w-0">
        <legend className="sr-only">Occasion</legend>
        <div className="relative -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-wrap lg:px-0">
          {OCCASIONS.map(([value, label]) => (
            <label
              key={value}
              className="flex min-h-12 shrink-0 cursor-pointer items-center rounded-pill bg-panel px-5 text-lg has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-focus-visible:outline-3 has-focus-visible:-outline-offset-3"
            >
              <input
                type="radio"
                name="occasion"
                className="sr-only"
                checked={occasion === value}
                onChange={() => choose({ occasion: value })}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <Segmented
          legend="Weather"
          name="weather"
          className="sm:w-80"
          value={weather}
          onChange={(value) => choose({ weather: value })}
          options={WEATHERS}
        />
        {bodyUrl && (
          <Segmented
            legend="Show outfits"
            name="show"
            className="sm:w-60"
            value={preview ? "me" : "flat"}
            onChange={(value) => setQuickPreview(value === "me")}
            options={[
              ["me", "On me"],
              ["flat", "Laid flat"],
            ]}
          />
        )}
      </div>

      {/* Where they are, not where the page starts: the outfit they turned down can be far below. */}
      <div role="status" className="fixed inset-x-5 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-2 mx-auto max-w-md lg:bottom-6">
        {said && (
          <p key={said} className="appear flex items-center justify-between gap-4 bg-ink px-4 py-1 text-ground">
            Noted. That one won&rsquo;t come back.
            <button
              ref={undo}
              type="button"
              aria-disabled={undoing}
              onClick={() =>
                startUndo(async () => {
                  await takeBackNo(said);
                  setRefused((r) => r.filter((no) => no.id !== said));
                  setSaid(null);
                  list.current?.focus({ preventScroll: true });
                })
              }
              className={`${quietButton} shrink-0`}
            >
              Undo
            </button>
          </p>
        )}
      </div>

      <div ref={list} tabIndex={-1} className="outline-none">
      {picks.length ? (
        <>
          <ul className="mt-7 grid grid-cols-1 [overflow-anchor:none] gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {picks.map((pick) => {
              const worn = pick.ids.flatMap((id) => garments.find((g) => g.id === id) ?? []);
              return (
                <li key={pick.ids.join()}>
                  <IdeaCard
                    idea={{ id: pick.ids.join(), ask: { occasion, weather, note: "" }, name: pick.title, why: pick.why, saved: false, garments: worn }}
                    look={looks.find((l) => same(l.garments.map((g) => g.id), pick.ids)) ?? null}
                    hasPhoto={hasPhoto}
                    bodyUrl={bodyUrl}
                    onSave={async () => void (await savePick(pick.ids, occasion, weather))}
                    onNo={async () => {
                      const id = await turnDown(pick.ids);
                      setRefused((r) => [...r, { id, ids: pick.ids }]);
                      setSaid(id);
                    }}
                  />
                </li>
              );
            })}
          </ul>
          {(more || seen.length > 0) && (
            <button
              type="button"
              onClick={() => setSeen((s) => (more ? [...s, ...picks.map((p) => p.ids)] : []))}
              className={`${quietButton} mt-6 text-lg`}
            >
              {more ? "Show me others" : "Back to the first ones"}
            </button>
          )}
        </>
      ) : (
        <p className="mt-7 max-w-md text-lg">
          Nothing in your closet is quite right for this one yet. Your wishlist page shows what would help most.
        </p>
      )}
      </div>

      <p className="mt-10">
        Going away?{" "}
        <Link href="/packing" className={quietButton}>
          Pack a suitcase
        </Link>
        <span className="mt-1 block">
          Big day coming up?{" "}
          <Link href="/events" className={quietButton}>
            Plan it with friends
          </Link>
        </span>
      </p>

      {hasStylist && <AskForm key={occasion} occasion={occasion} weather={weather} last={last} shown={shown} />}
      {children}
    </>
  );
}

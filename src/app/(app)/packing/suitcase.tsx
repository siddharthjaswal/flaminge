"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { FlatLay } from "@/components/flat-lay";
import { Photo } from "@/components/photo";
import { Segmented } from "@/components/segmented";
import { CATEGORIES } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { OCCASIONS, occasionName, WEATHERS, type Occasion, type Weather } from "@/lib/occasions";
import { packFor } from "@/lib/style/pack";
import type { StylePiece } from "@/lib/style/score";
import { learn, type Opinions } from "@/lib/style/taste";

const MOST = 14;

/** Changes as they tap: the engine runs here, so there's nothing to wait for. */
export function Suitcase({ garments, pieces, opinions }: { garments: Garment[]; pieces: StylePiece[]; opinions: Opinions }) {
  const [weather, setWeather] = useState<Weather>("mild");
  const [outfits, setOutfits] = useState<Partial<Record<Occasion, number>>>({ everyday: 3 });
  const [ticked, setTicked] = useState<string[]>([]);
  // The buttons answer at once, and the case catches up.
  const trip = useDeferredValue(useMemo(() => ({ weather, outfits, taste: learn(pieces, opinions) }), [weather, outfits, pieces, opinions]));
  const packed = useMemo(() => packFor(pieces, trip), [pieces, trip]);
  const wanted = Object.values(trip.outfits).reduce((sum, n) => sum + n, 0);
  const inCase = garments.filter((g) => packed.pieceIds.includes(g.id));
  const missing = wanted - packed.outfits.length;
  const step = (occasion: Occasion, by: number) =>
    setOutfits((now) => ({ ...now, [occasion]: Math.max(0, (now[occasion] ?? 0) + by) }));

  return (
    <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-14">
      <div>
        <Segmented legend="Weather there" name="weather" value={weather} onChange={setWeather} options={WEATHERS} />
        <ul className="mt-4 flex flex-col gap-1">
          {OCCASIONS.map(([occasion, label]) => {
            const n = outfits[occasion] ?? 0;
            return (
              <li key={occasion} className={`flex items-center justify-between bg-panel py-1 pr-1 pl-4 ${n ? "font-semibold" : ""}`}>
                {label}
                <span className="flex items-center">
                  <Step label={`One less for ${label.toLowerCase()}`} sign="less" disabled={!n} onClick={() => step(occasion, -1)} />
                  <span aria-live="polite" className="w-6 text-center tabular-nums">
                    {n}
                  </span>
                  <Step label={`One more for ${label.toLowerCase()}`} sign="more" disabled={Object.values(outfits).reduce((sum, n) => sum + n, 0) >= MOST} onClick={() => step(occasion, 1)} />
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="min-w-0">
        {inCase.length ? (
          <>
            <h2 className="text-3xl font-semibold">
              {inCase.length} pieces, {packed.outfits.length} {packed.outfits.length === 1 ? "outfit" : "outfits"}
            </h2>
            <p className="mt-2">Tick things off as they go in.</p>
            {CATEGORIES.map(({ value, plural }) => {
              const kind = inCase.filter((g) => g.category === value);
              if (!kind.length) return null;
              return (
                <fieldset key={value} className="mt-5 min-w-0">
                  <legend className="mb-2 font-semibold">{plural}</legend>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                    {kind.map((g) => (
                      <label
                        key={g.id}
                        className="block cursor-pointer text-sm has-checked:opacity-45 has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={ticked.includes(g.id)}
                          onChange={() => setTicked((t) => (t.includes(g.id) ? t.filter((id) => id !== g.id) : [...t, g.id]))}
                        />
                        <span className="block aspect-square bg-panel p-2">
                          <Photo src={g.imageUrl} alt="" className={`h-full w-full ${g.isCutout ? "cloth object-contain" : "object-cover"}`} />
                        </span>
                        <span className={`mt-1.5 block leading-snug ${ticked.includes(g.id) ? "line-through" : ""}`}>{g.name}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
            <h2 className="mt-12 text-2xl font-semibold">What to wear when</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
              {packed.outfits.map((outfit, i) => (
                <li key={i}>
                  <FlatLay
                    garments={outfit.ids.flatMap((id) => garments.find((g) => g.id === id) ?? [])}
                    className="aspect-[4/5] w-full"
                  />
                  <p className="mt-2 text-sm">{occasionName(outfit.occasion)}</p>
                  <p className="leading-snug font-semibold">{outfit.title}</p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-lg">{wanted ? "Your closet can't cover this trip yet." : "Add an outfit or two to start."}</p>
        )}
        {inCase.length > 0 && missing > 0 && (
          <p className="mt-6 max-w-lg bg-panel px-4 py-3">
            Your closet runs out {missing === 1 ? "one outfit" : `${missing} outfits`} short. Wear a favourite twice, nobody&rsquo;s counting.
          </p>
        )}
      </div>
    </div>
  );
}

function Step({ label, sign, disabled, onClick }: { label: string; sign: "less" | "more"; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid size-11 place-items-center disabled:opacity-35">
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4">
        <path d={sign === "less" ? "M5 12h14" : "M5 12h14M12 5v14"} strokeLinecap="round" />
      </svg>
    </button>
  );
}

"use client";

import { useState } from "react";
import { primaryButton, quietButton } from "@/components/button";
import { Segmented } from "@/components/segmented";
import type { Garment } from "@/lib/closet";
import { OCCASIONS, WEATHERS, type Occasion } from "@/lib/occasions";
import { coversYou } from "@/lib/outfit";
import { packFor, type PackingLook } from "@/lib/style/pack";
import type { StylePiece } from "@/lib/style/score";
import type { Taste } from "@/lib/style/taste";
import { saveWeather, useWeather } from "@/lib/weather";
import { PieceGrid, stickyBar } from "./piece-grid";

type Props = {
  garments: Garment[];
  pieces: StylePiece[];
  taste: Taste;
  picked: string[];
  setPicked: (ids: string[]) => void;
  /** With the looks to start from, when they were picked for them. */
  onNext: (ids: string[], looks?: PackingLook[]) => void;
  /** Back to a suitcase that's already packed. */
  onBack: (() => void) | null;
};
const MOST = 14;

/** Step one: everything they own, to tap what might come along. Or say what the trip is, and have it picked. */
export function PickPieces({ garments, pieces, taste, picked, setPicked, onNext, onBack }: Props) {
  const weather = useWeather();
  const here = picked.filter((id) => garments.some((g) => g.id === id));
  const wearable = garments.some((g) => here.includes(g.id) && ["top", "bottom", "one_piece"].includes(g.category));
  return (
    <section aria-label="Pick what might come">
      <p className="mt-5 max-w-lg text-lg">Tap what you might take. Next you&rsquo;ll see the looks it makes.</p>
      <Segmented legend="Weather there" name="weather" className="mt-4 sm:w-80" value={weather} onChange={saveWeather} options={WEATHERS} />
      {coversYou(pieces.map((p) => p.category)) && (
        <PickForMe
          onPick={(outfits) => {
            const packed = packFor(pieces, { weather, outfits, taste });
            onNext(packed.pieceIds, packed.outfits.map(({ ids, occasion }) => ({ ids, occasion })));
          }}
        />
      )}
      <PieceGrid garments={garments} on={here} look="picked" onToggle={(id) => setPicked(here.includes(id) ? here.filter((other) => other !== id) : [...here, id])} />
      <div className={stickyBar}>
        <button type="button" disabled={!wearable} onClick={() => onNext(here)} className={`${primaryButton} max-w-md`}>
          {here.length ? `See the looks (${here.length} ${here.length === 1 ? "piece" : "pieces"})` : "Tap a few pieces first"}
        </button>
        {here.length > 0 && !wearable && <p className="mt-2 text-sm">Add a top, a bottom or a one-piece to that.</p>}
        {onBack && (
          <button type="button" onClick={onBack} className={`${quietButton} mt-1`}>
            Back to my suitcase
          </button>
        )}
      </div>
    </section>
  );
}

function PickForMe({ onPick }: { onPick: (outfits: Partial<Record<Occasion, number>>) => void }) {
  const [outfits, setOutfits] = useState<Partial<Record<Occasion, number>>>({ everyday: 3 });
  const total = Object.values(outfits).reduce((sum, n) => sum + n, 0);
  const step = (occasion: Occasion, by: number) => setOutfits((now) => ({ ...now, [occasion]: Math.max(0, (now[occasion] ?? 0) + by) }));
  return (
    <details className="mt-4 max-w-md bg-panel px-4 py-1">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Or have it picked for you</summary>
      <p className="mt-1">Say how many outfits you need, and it finds the fewest pieces that cover them.</p>
      <ul className="mt-3 flex flex-col gap-1">
        {OCCASIONS.map(([occasion, label]) => {
          const n = outfits[occasion] ?? 0;
          return (
            <li key={occasion} className={`flex items-center justify-between ${n ? "font-semibold" : ""}`}>
              {label}
              <span className="flex items-center">
                <Step label={`One less for ${label.toLowerCase()}`} sign="less" disabled={!n} onClick={() => step(occasion, -1)} />
                <span aria-live="polite" className="w-6 text-center tabular-nums">
                  {n}
                </span>
                <Step label={`One more for ${label.toLowerCase()}`} sign="more" disabled={total >= MOST} onClick={() => step(occasion, 1)} />
              </span>
            </li>
          );
        })}
      </ul>
      <button type="button" disabled={!total} onClick={() => onPick(outfits)} className={`${primaryButton} mt-3 mb-3`}>
        Pick for me
      </button>
    </details>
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

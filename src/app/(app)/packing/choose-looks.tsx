"use client";

import Link from "next/link";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { Busy } from "@/components/loaders";
import { FlatLay } from "@/components/flat-lay";
import type { Garment } from "@/lib/closet";
import { occasionName } from "@/lib/occasions";
import type { PackingLook } from "@/lib/style/pack";
import { PieceGrid, stickyBar } from "./piece-grid";

type Props = {
  garments: Garment[];
  looks: PackingLook[];
  picked: string[];
  /** Keys of the looks they want. */
  kept: string[];
  setKept: (keys: string[]) => void;
  /** Pieces to bring that aren't in a look they kept. */
  extras: string[];
  setExtras: (ids: string[]) => void;
  error: string | null;
  pending: boolean;
  onPack: () => void;
  onBack: () => void;
};
const key = (ids: string[]) => [...ids].sort().join();

/** Step two: what the pile makes, on them. They keep the looks they like. */
export function ChooseLooks({ garments, looks, picked, kept, setKept, extras, setExtras, error, pending, onPack, onBack }: Props) {
  const wanted = looks.filter((l) => kept.includes(key(l.ids)));
  const inLooks = new Set(wanted.flatMap((l) => l.ids));
  const left = garments.filter((g) => picked.includes(g.id) && !inLooks.has(g.id));
  const coming = new Set([...inLooks, ...extras]);
  const all = kept.length === looks.length;
  const has = (...kinds: string[]) => garments.some((g) => picked.includes(g.id) && kinds.includes(g.category));
  const lacks = has("one_piece") ? null : !has("bottom") ? "bottom" : !has("top") ? "top" : null;
  return (
    <section aria-label="Choose your looks">
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6">
        <p className="max-w-lg text-lg">
          {looks.length === 1 ? "That makes one look." : `That makes ${looks.length} looks.`} Tap the ones you want to take.
        </p>
        <button type="button" onClick={() => setKept(all ? [] : looks.map((l) => key(l.ids)))} className={quietButton}>
          {all ? "Keep none" : "Keep them all"}
        </button>
      </div>
      {lacks && (
        <p className="mt-3 max-w-lg bg-panel px-4 py-3">
          There&rsquo;s no {lacks} in this pile, so you&rsquo;ll need something to wear with each of these.{" "}
          {garments.some((g) => g.category === lacks) ? (
            <button type="button" onClick={onBack} className={quietButton}>
              Pick a {lacks}
            </button>
          ) : (
            <Link href={`/add?kind=${lacks}`} className={`${quietButton} inline-flex items-center`}>
              Add a {lacks} to your closet
            </Link>
          )}
        </p>
      )}
      <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
        {looks.map((look) => {
          const id = key(look.ids);
          const on = kept.includes(id);
          const worn = look.ids.flatMap((one) => garments.find((g) => g.id === one) ?? []);
          return (
            <li key={id}>
              <label className="block cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
                <input type="checkbox" className="sr-only" checked={on} onChange={() => setKept(on ? kept.filter((k) => k !== id) : [...kept, id])} />
                <span className={`relative block rounded-corner ${on ? "outline-4 -outline-offset-4 outline-title" : ""}`}>
                  <FlatLay garments={worn} className={`aspect-[4/5] w-full`} />
                  <span className={`absolute right-2 bottom-2 rounded-pill px-3 py-1 text-sm font-semibold ${on ? "bg-pick text-on-pick" : "bg-ground"}`}>
                    {on ? "Taking it" : "Take it"}
                  </span>
                </span>
                {look.occasion && <span className="mt-2 block text-sm">{occasionName(look.occasion)}</span>}
                <span className={`block leading-snug font-semibold ${look.occasion ? "" : "mt-2"}`}>{worn.map((g) => g.name).join(", ")}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {left.length > 0 && (
        <div className="mt-10">
          <h2 className="text-xl font-semibold">Bring these as well?</h2>
          <p className="mt-1">You picked them, but they aren&rsquo;t in a look you&rsquo;re taking.</p>
          <PieceGrid
            garments={left}
            on={extras}
            look="picked"
            onToggle={(id) => setExtras(extras.includes(id) ? extras.filter((other) => other !== id) : [...extras, id])}
          />
        </div>
      )}
      <div className={stickyBar}>
        {error && (
          <p role="alert" className={`mb-3 max-w-md ${alertBox}`}>
            {error}
          </p>
        )}
        <button type="button" disabled={pending || !coming.size} onClick={onPack} className={`${primaryButton} max-w-md`}>
          {pending ? (
            <Busy>Opening the suitcase</Busy>
          ) : coming.size ? (
            `Pack ${wanted.length ? `${wanted.length} ${wanted.length === 1 ? "look" : "looks"}, ` : ""}${coming.size} ${coming.size === 1 ? "piece" : "pieces"}`
          ) : (
            "Take a look or two first"
          )}
        </button>
        <button type="button" disabled={pending} onClick={onBack} className={`${quietButton} mt-1`}>
          Change what I picked
        </button>
      </div>
    </section>
  );
}

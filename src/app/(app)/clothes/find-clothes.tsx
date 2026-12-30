"use client";

import Link from "next/link";
import { useState } from "react";
import { quietButton } from "@/components/button";
import { Pile } from "./pile";
import { field } from "@/components/detail-fields";
import { Photo } from "@/components/photo";
import { CATEGORIES, type Category } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { matches } from "@/lib/find";
import type { Shade } from "@/lib/style/palette";

type Props = { garments: Garment[]; /** The closet as its colours. */ shades: Shade[]; /** Outfits already tried on, which open for free. */ made: string[][]; hasPhoto: boolean };

/** Every piece at once, narrowed down by typing or by kind. Tapping pieces puts them in a pile to try on. */
export function FindClothes({ garments, shades, made, hasPhoto }: Props) {
  const [pile, setPile] = useState<string[]>([]);
  const [words, setWords] = useState("");
  const [kind, setKind] = useState<Category | null>(null);
  const [family, setFamily] = useState<string | null>(null);
  const shade = shades.find((s) => s.family === family);
  const kinds = CATEGORIES.filter((c) => garments.some((g) => g.category === c.value));
  const found = garments.filter((g) => (!kind || g.category === kind) && (!shade || shade.ids.includes(g.id)) && matches(g, words));
  const chip = (value: Category | null, label: string) => (
    <label
      key={label}
      className="flex min-h-11 shrink-0 cursor-pointer items-center rounded-pill bg-panel px-4 has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-focus-visible:outline-3 has-focus-visible:-outline-offset-3"
    >
      <input type="radio" name="kind" className="sr-only" checked={kind === value} onChange={() => setKind(value)} />
      {label}
    </label>
  );
  return (
    <>
      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <input
          type="search"
          aria-label="Find a piece"
          placeholder="Blue, linen, Uniqlo"
          value={words}
          onChange={(e) => setWords(e.target.value)}
          className={`${field} lg:max-w-sm`}
        />
        {kinds.length > 1 && (
          <fieldset className="min-w-0">
            <legend className="sr-only">Kind</legend>
            <div className="relative -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:px-0">
              {chip(null, "All")}
              {kinds.map((c) => chip(c.value, c.plural))}
            </div>
          </fieldset>
        )}
      </div>
      {shades.length > 2 && (
        <fieldset className="mt-3 min-w-0">
          <legend className="sr-only">Colour</legend>
          <div className="relative flex h-11 gap-0.5 overflow-x-auto rounded-pill">
            {shades.map(({ family: name, hex, ids }) => (
              <label
                key={name}
                title={`${name}, ${ids.length}`}
                // As wide as there is of it, but never too thin to tap.
                style={{ flexGrow: ids.length, backgroundColor: hex }}
                className={`relative min-w-7 shrink-0 basis-0 cursor-pointer has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 ${shade && shade.family !== name ? "opacity-35" : ""}`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={shade?.family === name}
                  onChange={() => setFamily((now) => (now === name ? null : name))}
                />
                <span className="sr-only">
                  {name}, {ids.length}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <p role="status" className="mt-4">
        {found.length
          ? `${found.length} ${shade ? `${shade.family} ` : ""}${found.length === 1 ? "piece" : "pieces"}. Tap a few to try them on together.`
          : "Nothing matches that."}
      </p>
      {!found.length && (
        <button
          type="button"
          onClick={() => {
            setWords("");
            setKind(null);
            setFamily(null);
          }}
          className={quietButton}
        >
          Show everything
        </button>
      )}
      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-5">
        {found.map((g, i) => (
          <li key={g.id} className="min-w-0">
            <div className="swing-tag">
            <label className="block cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
              <input
                type="checkbox"
                className="sr-only"
                checked={pile.includes(g.id)}
                onChange={() => setPile((p) => (p.includes(g.id) ? p.filter((id) => id !== g.id) : [...p, g.id]))}
              />
              <span
                className={`relative block aspect-square bg-panel ${g.isCutout ? "p-4" : ""} ${pile.includes(g.id) ? "outline-4 -outline-offset-4 outline-title" : ""}`}
              >
                <Photo
                  eager={i < 10}
                  src={g.imageUrl}
                  alt=""
                  className={`h-full w-full ${g.isCutout ? "cloth object-contain" : "object-cover"}`}
                />
                <Tick on={pile.includes(g.id)} />
              </span>
              <span className="mt-2 block leading-snug font-semibold">{g.name}</span>
            </label>
            <p className="text-sm">{g.note}</p>
            <Link href={`/clothes/${g.id}`} className={`${quietButton} inline-flex items-center`}>
              Edit<span className="sr-only"> {g.name}</span>
            </Link>
            </div>
          </li>
        ))}
      </ul>
      {pile.length > 0 && (
        <Pile
          pieces={pile.flatMap((id) => garments.find((g) => g.id === id) ?? [])}
          made={made}
          hasPhoto={hasPhoto}
          onRemove={(id) => setPile((p) => p.filter((other) => other !== id))}
          onClear={() => setPile([])}
        />
      )}
    </>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`absolute top-2 right-2 grid size-7 place-items-center rounded-full border-2 ${on ? "border-title bg-title text-panel" : "border-line bg-panel"}`}
    >
      {on && (
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3.5">
          <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

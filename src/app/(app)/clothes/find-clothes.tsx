"use client";

import Link from "next/link";
import { useState } from "react";
import { quietButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Photo } from "@/components/photo";
import { CATEGORIES, type Category } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { matches } from "@/lib/find";

/** Every piece at once, narrowed down by typing or by kind. */
export function FindClothes({ garments }: { garments: Garment[] }) {
  const [words, setWords] = useState("");
  const [kind, setKind] = useState<Category | null>(null);
  const kinds = CATEGORIES.filter((c) => garments.some((g) => g.category === c.value));
  const found = garments.filter((g) => (!kind || g.category === kind) && matches(g, words));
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
      <p role="status" className="mt-4">
        {found.length ? `${found.length} ${found.length === 1 ? "piece" : "pieces"}` : "Nothing matches that."}
      </p>
      {!found.length && (
        <button
          type="button"
          onClick={() => {
            setWords("");
            setKind(null);
          }}
          className={quietButton}
        >
          Show everything
        </button>
      )}
      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-5">
        {found.map((g, i) => (
          <li key={g.id} className="min-w-0">
            <div className={`aspect-square bg-panel ${g.isCutout ? "p-4" : ""}`}>
              <Photo
                eager={i < 10}
                src={g.imageUrl}
                alt=""
                className={`h-full w-full ${g.isCutout ? "cloth object-contain" : "object-cover"}`}
              />
            </div>
            <p className="mt-2 truncate font-semibold">{g.name}</p>
            <p className="truncate text-sm">{g.note || <>&nbsp;</>}</p>
            <p className="flex gap-5">
              <Link href={`/?wear=${g.id}`} className={`${quietButton} inline-flex items-center`}>
                Wear it<span className="sr-only">: {g.name}</span>
              </Link>
              <Link href={`/clothes/${g.id}`} className={`${quietButton} inline-flex items-center`}>
                Edit<span className="sr-only"> {g.name}</span>
              </Link>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { createLook } from "@/app/actions";
import { CATEGORIES, type Category } from "@/lib/categories";
import type { Garment } from "@/lib/data";
import { primaryButton } from "./button";
import { recallOutfit, rememberOutfit, type Picks, type Style } from "./last-outfit";
import { Rail } from "./rail";

export function DressingRoom({ garments, hasBodyPhoto }: { garments: Garment[]; hasBodyPhoto: boolean }) {
  const of = (category: Category) => garments.filter((g) => g.category === category);
  const hasSeparates = of("top").length + of("bottom").length > 0;
  const hasOnePieces = of("one_piece").length > 0;

  const closet = garments.map((g) => g.id).join();
  const [remembered] = useState(() => recallOutfit(closet));
  const [style, setStyle] = useState<Style>(
    remembered?.style ?? (hasSeparates || !hasOnePieces ? "separates" : "one_piece"),
  );
  const [picks, setPicks] = useState<Picks>(
    remembered?.picks ?? { top: of("top")[0]?.id, bottom: of("bottom")[0]?.id, one_piece: of("one_piece")[0]?.id },
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const worn: Category[] =
    style === "separates" ? ["top", "bottom", "outerwear", "shoes"] : ["one_piece", "outerwear", "shoes"];
  const rails = CATEGORIES.filter((c) => worn.includes(c.value) && of(c.value).length).sort(
    (a, b) => worn.indexOf(a.value) - worn.indexOf(b.value),
  );
  const chosen = rails.flatMap(({ value }) => garments.filter((g) => g.id === picks[value]));

  function tryOn() {
    rememberOutfit({ closet, style, picks });
    startTransition(async () => {
      const result = await createLook(chosen.map((g) => g.id));
      setError(result?.error ?? null);
    });
  }

  return (
    <>
      <h1 className="sr-only">Your closet</h1>
      {hasSeparates && hasOnePieces && (
        <fieldset className="mx-auto mt-4 flex rounded-full bg-white p-1">
          <legend className="sr-only">Outfit type</legend>
          {(
            [
              ["separates", "Top and bottom"],
              ["one_piece", "One-piece"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className="flex min-h-11 cursor-pointer items-center rounded-full px-5 has-checked:bg-ink has-checked:font-bold has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
            >
              <input
                type="radio"
                name="style"
                className="sr-only"
                checked={style === value}
                onChange={() => setStyle(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}

      <div className="mt-4 flex flex-1 flex-col justify-center gap-3">
        {rails.map(({ value, plural }) => (
          <Rail
            key={value}
            label={plural}
            garments={of(value)}
            emptyHanger={value === "outerwear" || value === "shoes" ? "first" : "last"}
            selected={picks[value] ?? null}
            onSelect={(id) => setPicks((p) => (p[value] === id ? p : { ...p, [value]: id }))}
          />
        ))}
      </div>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mb-14 bg-lining pt-3 pb-5">
        <div className="mx-auto w-full max-w-md px-5">
          <p role="alert" className={error ? "mb-2 bg-white px-4 py-3 text-tomato" : ""}>
            {error}
          </p>
          {hasBodyPhoto ? (
            <button type="button" onClick={tryOn} disabled={pending || !chosen.length} className={primaryButton}>
              {pending ? "Getting dressed" : "Try it on"}
            </button>
          ) : (
            <Link href="/you" className={primaryButton}>
              Add your photo to try these on
            </Link>
          )}
        </div>
      </div>
    </>
  );
}

"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { createLook } from "@/app/actions";
import { CATEGORIES, type Category } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { alertBox, primaryButton } from "./button";
import { recallOutfit, rememberOutfit, type Picks, type Style } from "./last-outfit";
import { Photo } from "./photo";
import { Rail } from "./rail";
import { Segmented } from "./segmented";

export function DressingRoom({ garments, bodyPhoto }: { garments: Garment[]; bodyPhoto: string | null }) {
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
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-14 lg:px-8 lg:pt-6">
      <h1 className="sr-only">Your closet</h1>

      <div className="flex flex-1 flex-col lg:order-2">
        {hasSeparates && hasOnePieces && (
          <Segmented
            legend="Outfit type"
            name="style"
            className="mx-auto mt-4 lg:mx-0 lg:mt-0 lg:self-start"
            value={style}
            onChange={setStyle}
            options={[
              ["separates", "Top and bottom"],
              ["one_piece", "One-piece"],
            ]}
          />
        )}
        <div className="mt-4 flex flex-1 flex-col justify-center gap-3 lg:justify-start lg:gap-5">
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
      </div>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mb-14 bg-ground pt-3 pb-5 lg:top-6 lg:bottom-auto lg:order-1 lg:m-0 lg:p-0">
        <div className="mx-auto w-full max-w-md px-5 lg:px-0">
          <OutfitPanel bodyPhoto={bodyPhoto} chosen={chosen} />
          <p role="alert" className={error ? `mb-2 ${alertBox}` : ""}>
            {error}
          </p>
          {bodyPhoto ? (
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
    </div>
  );
}

/** Wide screens only: you, and what you've picked so far. */
function OutfitPanel({ bodyPhoto, chosen }: { bodyPhoto: string | null; chosen: Garment[] }) {
  return (
    <div className="mb-5 hidden lg:block">
      {bodyPhoto ? (
        <div className="bg-card p-2">
          <Photo src={bodyPhoto} alt="You" className="h-[min(26rem,calc(100dvh-24rem))] w-full object-contain" />
        </div>
      ) : (
        <div className="grid h-[min(26rem,calc(100dvh-24rem))] place-items-center bg-panel p-8 text-center">
          <p>Your photo goes here, so you can see the outfit on you.</p>
        </div>
      )}
      <h2 className="mt-5 font-semibold">Your outfit</h2>
      {chosen.length ? (
        <ul className="mt-2 flex gap-2">
          {chosen.map((g) => (
            <li key={g.id} className="w-1/4">
              <Photo src={g.imageUrl} alt={g.name} className="aspect-[4/5] w-full bg-card object-cover p-1" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2">Click something on a rail to start.</p>
      )}
    </div>
  );
}

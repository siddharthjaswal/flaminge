"use client";

import { useState, useTransition } from "react";
import { suggest } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { CategoryIcon } from "@/components/category-icon";
import { Photo } from "@/components/photo";
import { Segmented } from "@/components/segmented";
import type { Garment, ShopsFor, Suggestion } from "@/lib/closet";
import { Busy, HangerRail } from "@/components/loaders";

type Item = Omit<Suggestion, "goesWith"> & { goesWith: Garment[] };
type Props = { shopsFor: ShopsFor | null; items: Item[]; isOld: boolean };

const SECTION: Record<ShopsFor, string> = { men: "men's ", women: "women's ", both: "" };
const search = (name: string, shopsFor: ShopsFor) =>
  `https://www.google.com/search?${new URLSearchParams({ tbm: "shop", q: SECTION[shopsFor] + name })}`;

/** What to buy next, worked out from what's in the closet. */
export function Missing({ shopsFor: saved, items, isOld }: Props) {
  const [shopsFor, setShopsFor] = useState<ShopsFor | null>(saved);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ask = (choice: ShopsFor) => startTransition(async () => setError((await suggest(choice))?.error ?? null));

  return (
    <section className="mt-14 border-t border-line pt-8 lg:mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold">What your closet is missing</h2>
          <p className="mt-2 max-w-lg">
            {items.length
              ? "The pieces that would make the most new outfits with what you own."
              : "AI looks at what you own and picks four pieces that would make the most new outfits."}
          </p>
        </div>
        <Segmented
          legend="I shop for"
          name="shops-for"
          className="w-full sm:w-80"
          value={shopsFor}
          onChange={(choice) => {
            setShopsFor(choice);
            if (items.length) ask(choice);
          }}
          options={[
            ["women", "Women's"],
            ["men", "Men's"],
            ["both", "Both"],
          ]}
        />
      </div>

      {error && (
        <p role="alert" className={`mt-4 ${alertBox}`}>
          {error}
        </p>
      )}
      {items.length > 0 && saved && (
        <ol className={`mt-6 grid gap-2 lg:grid-cols-2 lg:gap-4 ${pending ? <Busy>opacity-60</Busy> : ""}`}>
          {items.map((item) => (
            <li key={item.name} className="flex gap-4 bg-panel p-4">
              <CategoryIcon category={item.category} className="mt-0.5 size-9 shrink-0" />
              <div className="min-w-0 flex-1">
                <h3 className="text-lg leading-snug font-semibold">{item.name}</h3>
                <p>{item.why}</p>
                <a
                  href={search(item.name, saved)}
                  target="_blank"
                  rel="noreferrer"
                  className={`${quietButton} inline-flex items-center`}
                >
                  Find one
                </a>
              </div>
              {item.goesWith.length > 0 && (
                <ul aria-label="Goes with" className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                  {item.goesWith.map((g) => (
                    <li key={g.id}>
                      <Photo
                        src={g.imageUrl}
                        alt={g.name}
                        className={`size-11 sm:size-14 ${g.isCutout ? "cloth object-contain" : "object-cover"}`}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}

      {pending && <HangerRail className="mt-10 mb-10 text-lg">Working out what&rsquo;s missing</HangerRail>}
      <div className="mt-5 max-w-md">
        {!items.length ? (
          <button
            type="button"
            disabled={pending || !shopsFor}
            onClick={() => shopsFor && ask(shopsFor)}
            className={primaryButton}
          >
            {pending ? <Busy>Going through your closet</Busy> : shopsFor ? "Suggest pieces" : "Choose what you shop for"}
          </button>
        ) : (
          <>
            <p>{isOld ? "Your closet has changed since these." : "Found one you like? Paste its link at the top."}</p>
            <button
              type="button"
              disabled={pending || !shopsFor}
              onClick={() => shopsFor && ask(shopsFor)}
              className={quietButton}
            >
              {pending ? <Busy>Going through your closet</Busy> : "Suggest again"}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

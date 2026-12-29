"use client";

import { useMemo, useState } from "react";
import { quietButton } from "@/components/button";
import { CategoryIcon } from "@/components/category-icon";
import { Photo } from "@/components/photo";
import { Segmented } from "@/components/segmented";
import type { Garment } from "@/lib/closet";
import { gaps, type ShopsFor } from "@/lib/style/gaps";
import type { StylePiece } from "@/lib/style/score";

type Props = { pieces: StylePiece[]; garments: Garment[]; shopsFor: ShopsFor };

const SECTION: Record<ShopsFor, string> = { men: "men's ", women: "women's ", both: "" };
const search = (name: string, shopsFor: ShopsFor) =>
  `https://www.google.com/search?${new URLSearchParams({ tbm: "shop", q: SECTION[shopsFor] + name })}`;

/** What to buy next. Counts the outfits each thing would add, right here in the browser, so it's instant and free. */
export function Missing({ pieces, garments, shopsFor: usual }: Props) {
  const [shopsFor, setShopsFor] = useState(usual);
  const items = useMemo(() => gaps(pieces, shopsFor), [pieces, shopsFor]);
  if (!items.length) return null;
  return (
    <section className="mt-14 border-t border-line pt-8 lg:mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold">What your closet is missing</h2>
          <p className="mt-2 max-w-lg">Worked out from the colours and kinds you own, and what goes with them.</p>
        </div>
        <Segmented
          legend="I shop for"
          name="shops-for"
          className="w-full sm:w-80"
          value={shopsFor}
          onChange={setShopsFor}
          options={[
            ["women", "Women's"],
            ["men", "Men's"],
            ["both", "Both"],
          ]}
        />
      </div>
      <ol className="mt-6 grid gap-2 lg:grid-cols-2 lg:gap-4">
        {items.map((item) => (
          <li key={item.name} className="flex gap-4 bg-panel p-4">
            <CategoryIcon category={item.category} className="mt-0.5 size-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <h3 className="text-lg leading-snug font-semibold">{item.name}</h3>
              <p>{item.why}</p>
              <a
                href={search(item.name, shopsFor)}
                target="_blank"
                rel="noreferrer"
                className={`${quietButton} inline-flex items-center`}
              >
                Find one
              </a>
            </div>
            {item.goesWith.length > 0 && (
              <ul aria-label="Goes with" className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                {item.goesWith
                  .flatMap((id) => garments.find((g) => g.id === id) ?? [])
                  .map((g) => (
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
      <p className="mt-5">Found one you like? Paste its link at the top.</p>
    </section>
  );
}

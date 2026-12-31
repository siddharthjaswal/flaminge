"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { gotWish, tryHere } from "@/app/actions";
import { Photo } from "@/components/photo";
import { Scene } from "@/components/scene";
import type { Look, Wish } from "@/lib/closet";
import type { SizeAdvice } from "@/lib/style/sizes";
import { Busy, Working } from "@/components/loaders";

/** How this wish looked on them, if it has been tried. */
export type Tried = Pick<Look, "id" | "state" | "imageUrl" | "isCutout">;
type Props = { wish: Wish; look: Tried | null; hasPhoto: boolean; hasClothes: boolean; advice: SizeAdvice | null; /** How many of their clothes it goes with. */ partners: number; /** Something nearly the same that they own. */ twin: { id: string; name: string } | null };

const pill =
  "flex min-h-11 w-full items-center justify-center rounded-pill bg-accent px-4 text-center font-semibold text-on-accent disabled:opacity-60";
const small = "min-h-11 underline decoration-1 underline-offset-4 disabled:opacity-60 inline-flex items-center";

export function WishCard({ wish, look, hasPhoto, hasClothes, advice, partners, twin }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [trying, startTrying] = useTransition();
  const [buying, startBuying] = useTransition();
  const worn = look?.state === "done" && look.imageUrl;
  const working = trying || look?.state === "working";
  const about = [wish.brand, wish.price].filter(Boolean).join(", ");

  return (
    <article className="swing-tag flex h-full flex-col">
      <div className="relative overflow-hidden">
        {worn ? (
          <>
            <Link href={`/looks/${look.id}`} aria-label={`Open the look with ${wish.name}`} className="block">
              <Scene src={worn} alt={`You wearing ${wish.name}`} isCutout={look.isCutout} className="aspect-[3/4] w-full" />
            </Link>
            <Photo
              src={wish.imageUrl}
              alt=""
              className="absolute bottom-2 left-2 h-16 w-13 rounded-small bg-card object-cover p-1 lg:h-20 lg:w-16"
            />
          </>
        ) : (
          <Photo
            src={wish.imageUrl}
            alt=""
            className={`aspect-[3/4] w-full bg-card object-contain p-2 ${working ? "opacity-60" : ""}`}
          />
        )}
        {working && <Working>Getting dressed</Working>}
      </div>

      <h2 className="mt-3 leading-snug font-semibold">
        <Link href={`/clothes/${wish.id}`} className="-my-2.5 block py-2.5 underline-offset-4 hover:underline">
          <span className="line-clamp-2">{wish.name}</span>
        </Link>
      </h2>
      {about && <p className="text-sm">{about}</p>}
      {twin && (
        <p className="text-sm">
          A lot like your{" "}
          <Link href={`/clothes/${twin.id}`} className={`${small} font-semibold`}>
            {twin.name}
          </Link>
        </p>
      )}
      {partners > 0 && (
        <p className="text-sm">
          <Link href={`/clothes/${wish.id}#ways`} className={`${small} leading-snug`}>
            Goes with {partners} {partners === 1 ? "thing" : "things"} you own
          </Link>
        </p>
      )}
      {advice && (
        <p className="text-sm">
          <strong className="font-semibold">Get {/^\d/.test(advice.size) ? `size ${advice.size}` : advice.size}.</strong> {advice.why}.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-alert">
          {error}
        </p>
      )}

      <div className="mt-auto pt-3">
        {!hasPhoto ? (
          <Link href="/you" className={pill}>
            Add your photo
          </Link>
        ) : worn ? (
          hasClothes && (
            <Link href={`/?try=${wish.id}`} className={pill}>
              Style it
            </Link>
          )
        ) : (
          <button
            type="button"
            disabled={working}
            onClick={() => startTrying(async () => setError((await tryHere([wish.id]))?.error ?? null))}
            className={pill}
          >
            {look?.state === "failed" ? "Try again" : "Try it on"}
          </button>
        )}
        <div className="flex flex-wrap gap-x-4 text-sm">
          {wish.sourceUrl && (
            <a href={wish.sourceUrl} target="_blank" rel="noreferrer" className={small}>
              Shop
            </a>
          )}
          <button
            type="button"
            disabled={buying}
            onClick={() => startBuying(async () => void (await gotWish(wish.id)))}
            className={small}
          >
            {buying ? <Busy>Moving</Busy> : "I bought it"}
          </button>
        </div>
      </div>
    </article>
  );
}

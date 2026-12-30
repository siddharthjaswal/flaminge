"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { tryOurs } from "@/app/actions";
import { alertBox, primaryButton, quietButton, screenTitle } from "@/components/button";
import { Busy } from "@/components/loaders";
import { Photo } from "@/components/photo";
import { Scene } from "@/components/scene";
import { Segmented } from "@/components/segmented";
import type { Body } from "@/lib/closet";
import { FIRST_OUTFITS, outfitPicture } from "@/lib/first-outfits";

type Props = { body: Body; failed: boolean; /** The first look is on us. */ isFirst: boolean };

/** Something to choose while their cut-out is being made. The try-on works from the photo, so it needn't wait for that. */
export function PickOutfit({ body, failed, isFirst }: Props) {
  const [dressesAs, setDressesAs] = useState<"women" | "men" | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // The page before this one was scrolled down to its button.
  useEffect(() => {
    scrollTo(0, 0); // In newer browsers this gives something back, which React would take for a clean-up.
  }, []);
  // Two of each until they say.
  const shown = dressesAs ? FIRST_OUTFITS.filter((outfit) => outfit.for === dressesAs) : FIRST_OUTFITS.slice(0, 4);
  const chosen = shown.some((outfit) => outfit.id === picked) ? picked : null;
  const cutting = body.cutout === "working";
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-14">
      <div className="flex items-center gap-4 bg-panel p-3 lg:block lg:p-0 lg:[background:none]">
        <div className="relative w-20 shrink-0 overflow-hidden lg:w-full">
          <Scene lively src={body.imageUrl} alt="You" isCutout={body.isCutout} className="h-28 w-full lg:h-112" />
          {cutting && <span aria-hidden className="steam absolute inset-0" />}
        </div>
        <p role="status" className="leading-snug lg:mt-3">
          {cutting ? "Cutting you out of your photo. No need to wait for it." : body.isCutout ? "That's you, ready to get dressed." : "That's you."}
        </p>
      </div>
      <div className="min-w-0">
        <h1 className={screenTitle}>What shall we put you in?</h1>
        <Segmented
          legend="Show me"
          name="dresses-as"
          className="mt-4 max-w-xs"
          value={dressesAs}
          onChange={setDressesAs}
          options={[
            ["women", "Women's"],
            ["men", "Men's"],
          ]}
        />
        <fieldset disabled={pending} className="mt-5 min-w-0">
          <legend className="sr-only">Outfit</legend>
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4">
            {shown.map(({ id, occasion, name, flat }) => (
              <label key={id} className="group cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
                <input type="radio" name="outfit" className="sr-only" checked={picked === id} onChange={() => setPicked(id)} />
                <Photo
                  eager
                  src={outfitPicture(id)}
                  alt=""
                  className={`aspect-[3/4] w-full bg-panel ${flat ? "cloth object-contain" : "object-cover"} group-has-checked:outline-4 group-has-checked:outline-offset-2 group-has-checked:outline-title`}
                />
                <span className="mt-2.5 block leading-snug font-semibold">{occasion}</span>
                <span className="block text-sm">{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p role="alert" className={error || failed ? `mt-4 ${alertBox}` : ""}>
          {error ?? (failed ? "That one didn't work, and it's not your photo's fault. Try again, or pick another." : null)}
        </p>
        <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] mt-5 bg-ground py-3 lg:static lg:max-w-md">
          <button
            type="button"
            disabled={!chosen || pending}
            onClick={() => startTransition(async () => setError((await tryOurs(chosen!))?.error ?? null))}
            className={primaryButton}
          >
            {pending ? <Busy>Getting dressed</Busy> : chosen ? "Dress me in this" : "Pick an outfit"}
          </button>
          <p className="mt-2 text-center text-sm">
            {isFirst ? "Your first look is on us. " : "Uses one of your AI pictures. "}
            <Link href="/" className={quietButton}>
              Skip this
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

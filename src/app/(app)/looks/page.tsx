import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { Hanger } from "@/components/hanger";
import { KeepChecking } from "@/components/keep-checking";
import { Loading } from "@/components/logo";
import { Photo } from "@/components/photo";
import { BackdropSwitch, Scene } from "@/components/scene";
import { requireSession } from "@/lib/auth";
import type { Look } from "@/lib/closet";
import { lookName } from "@/lib/look-name";

export const metadata: Metadata = { title: "Looks" };

export default function LooksPage() {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-7xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Getting your looks" />}>
        <Looks />
      </Suspense>
    </div>
  );
}

async function Looks() {
  const { closet } = await requireSession();
  const looks = await closet.looks();
  if (!looks.length) {
    return (
      <div className="max-w-md">
        <h1 className={screenTitle}>Your looks</h1>
        <p className="mt-4 mb-8 text-lg">Outfits you try on are kept here, so you can compare them later.</p>
        <Link href="/" className={primaryButton}>
          Go to your closet
        </Link>
      </div>
    );
  }
  return (
    <>
      {looks.some((look) => look.state === "working") && <KeepChecking />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={screenTitle}>Your looks</h1>
        {looks.some((look) => look.isCutout) && <BackdropSwitch className="w-full sm:w-80" />}
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
        {looks.map((look, i) => (
          // The newest look gets the most room.
          <li key={look.id} className={i ? "" : "col-span-2 lg:row-span-2"}>
            <LookCard look={look} big={!i} />
          </li>
        ))}
      </ul>
    </>
  );
}

const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

function LookCard({ look, big }: { look: Look; big: boolean }) {
  const name = lookName(look.garments);
  const frame = big ? "aspect-[4/5] w-full lg:aspect-auto lg:h-[calc(100dvh-16.5rem)] lg:min-h-120" : "aspect-[3/4] w-full";
  const src = big ? look.imageUrl : look.thumbUrl;
  return (
    <Link href={`/looks/${look.id}`} className="group block">
      {look.state === "done" && src ? (
        <Scene src={src} alt="" isCutout={look.isCutout} className={frame} />
      ) : (
        <span className={`flex flex-col items-center justify-center gap-3 bg-panel ${frame}`}>
          <Hanger className={`w-20 ${look.state === "working" ? "sway" : ""}`} />
          {look.state === "working" ? "Getting dressed" : "Didn't work"}
        </span>
      )}
      <span className="mt-3 flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span
            className={`line-clamp-2 leading-snug font-semibold group-hover:underline ${big ? "text-xl" : ""} underline-offset-4`}
          >
            {name}
          </span>
          <span className="block text-sm">{DAY.format(look.madeAt)}</span>
        </span>
        <span aria-hidden className={`shrink-0 gap-1 ${big ? "flex" : "hidden lg:flex"}`}>
          {look.garments.slice(0, big ? 4 : 2).map((g) => (
            <Photo
              key={g.id}
              src={g.imageUrl}
              alt=""
              className={`${big ? "size-14" : "size-10"} ${g.isCutout ? "cloth object-contain" : "object-cover"}`}
            />
          ))}
        </span>
      </span>
    </Link>
  );
}

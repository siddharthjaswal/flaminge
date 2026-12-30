import type { Metadata } from "next";
import { Suspense } from "react";
import { screenTitle } from "@/components/button";
import { PlanLinks } from "@/components/plan-links";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { DiaryBoard } from "./diary-board";

export const metadata: Metadata = { title: "Diary" };

export default function DiaryPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-7xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Diary</h1>
      <p className="mt-2 text-lg">What you wore, and what you&rsquo;re going to.</p>
      <Suspense fallback={<Loading label="Turning the pages" />}>
        <Diary />
      </Suspense>
    </div>
  );
}

async function Diary() {
  const { closet } = await requireSession();
  const [entries, garments, looks, pieces, opinions] = await Promise.all([
    closet.diary(),
    closet.garments(),
    closet.looks(),
    closet.styleCloset(),
    closet.opinions(),
  ]);
  const noted = await closet.diaryPieces(entries);
  const pictures = looks.flatMap(({ id, thumbUrl, imageUrl, isCutout }) =>
    thumbUrl && imageUrl ? [{ id, thumbUrl, imageUrl, isCutout }] : [],
  );
  return (
    <>
      <DiaryBoard entries={entries} garments={garments} noted={noted} looks={pictures} pieces={pieces} opinions={opinions} />
      <section className="mt-14 border-t border-line pt-8">
        <h2 className="text-3xl font-semibold">Something coming up?</h2>
        <PlanLinks only={["/packing", "/events"]} className="mt-4 lg:max-w-3xl lg:grid-cols-2 lg:gap-4" />
      </section>
    </>
  );
}

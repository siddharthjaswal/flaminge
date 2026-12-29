import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { EmptyRail } from "@/components/empty-rail";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { coversYou } from "@/lib/outfit";
import { Suitcase } from "./suitcase";

export const metadata: Metadata = { title: "Packing" };

export default function PackingPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-7xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Pack a suitcase</h1>
      <p className="mt-2 max-w-lg text-lg text-balance">
        Say what you&rsquo;ll be doing, and we&rsquo;ll find the fewest pieces that cover it.
      </p>
      <Suspense fallback={<Loading label="Fetching the suitcase" />}>
        <Packing />
      </Suspense>
    </div>
  );
}

async function Packing() {
  const { closet } = await requireSession();
  const [garments, pieces, opinions] = await Promise.all([closet.garments(), closet.styleCloset(), closet.opinions()]);
  if (!coversYou(pieces.map((p) => p.category)))
    return (
      <EmptyRail>
        <p className="mb-6 text-lg">Hang up a top and a bottom first, and there&rsquo;ll be something to pack.</p>
        <Link href="/add" className={primaryButton}>
          Add clothes
        </Link>
      </EmptyRail>
    );
  return <Suitcase garments={garments} pieces={pieces} opinions={opinions} />;
}

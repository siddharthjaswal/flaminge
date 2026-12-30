import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { EmptyRail } from "@/components/empty-rail";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { Packing } from "./packing";

export const metadata: Metadata = { title: "Packing" };

export default function PackingPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-7xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Pack a suitcase</h1>
      <Suspense fallback={<Loading label="Fetching the suitcase" />}>
        <Suitcase />
      </Suspense>
    </div>
  );
}

async function Suitcase() {
  const { closet } = await requireSession();
  const [garments, pieces, opinions, suitcase] = await Promise.all([
    closet.garments(),
    closet.styleCloset(),
    closet.opinions(),
    closet.suitcase(),
  ]);
  if (!pieces.length)
    return (
      <EmptyRail>
        <p className="mb-6 text-lg">There&rsquo;s nothing in your closet to pack yet.</p>
        <Link href="/add" className={primaryButton}>
          Add clothes
        </Link>
      </EmptyRail>
    );
  return <Packing garments={garments} pieces={pieces} opinions={opinions} suitcase={suitcase} />;
}

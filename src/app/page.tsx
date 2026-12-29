import Link from "next/link";
import { Suspense } from "react";
import { primaryButton } from "@/components/button";
import { DressingRoom } from "@/components/dressing-room";
import { Hanger, HangerLoading } from "@/components/hanger";
import { getBodyPhotoUrl, getCloset } from "@/lib/data";

// Try-ons started here finish after the response is sent, within this limit.
export const maxDuration = 120;

export default function ClosetPage() {
  return (
    <Suspense fallback={<HangerLoading label="Opening your closet" />}>
      <Closet />
    </Suspense>
  );
}

async function Closet() {
  const [garments, bodyPhoto] = await Promise.all([getCloset(), getBodyPhotoUrl()]);
  if (garments.length) {
    // Next.js keeps visited pages alive, so remount when the closet changes or old picks would linger.
    const key = garments.map((g) => g.id).join();
    return <DressingRoom key={key} garments={garments} hasBodyPhoto={Boolean(bodyPhoto)} />;
  }

  return (
    <div className="flex flex-1 flex-col">
      <div aria-hidden className="relative mt-8 flex justify-center gap-6 overflow-hidden pt-2">
        <div className="absolute inset-x-0 top-3 h-2 bg-ink" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Hanger key={i} className="w-28 shrink-0" />
        ))}
      </div>
      <div className="mx-auto mt-12 w-full max-w-md px-5">
        <h1 className="font-display text-5xl leading-[1.05] text-balance">Your closet is empty</h1>
        <p className="mt-4 mb-8 text-lg">
          Add a top and a bottom, then a photo of yourself. You&rsquo;ll see the outfit on you before you put it on.
        </p>
        <Link href="/add" className={primaryButton}>
          Add your first piece
        </Link>
      </div>
    </div>
  );
}

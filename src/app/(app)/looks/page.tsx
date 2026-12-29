import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { Hanger } from "@/components/hanger";
import { Loading } from "@/components/logo";
import { Photo } from "@/components/photo";
import { requireSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Looks" };

export default function LooksPage() {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-7xl flex-1 flex-col px-5 lg:px-8">
      <h1 className={screenTitle}>Your looks</h1>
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
      <div className="mt-4 max-w-md">
        <p className="mb-8 text-lg">Outfits you try on are kept here, so you can compare them later.</p>
        <Link href="/" className={primaryButton}>
          Go to your closet
        </Link>
      </div>
    );
  }
  return (
    <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-6">
      {looks.map((look) => {
        const name = look.garments.map((g) => g.name).join(" and ") || "Look";
        return (
          <li key={look.id}>
            <Link href={`/looks/${look.id}`} className="block bg-panel p-2">
              {look.state === "done" && look.thumbUrl ? (
                <Photo src={look.thumbUrl} alt={name} className="aspect-[3/4] w-full object-cover" />
              ) : (
                <span className="flex aspect-[3/4] flex-col items-center justify-center gap-3 bg-ground">
                  <Hanger className="w-20" />
                  {look.state === "working" ? "Getting dressed" : "Didn't work"}
                </span>
              )}
              <span className="mt-2 block truncate">{name}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

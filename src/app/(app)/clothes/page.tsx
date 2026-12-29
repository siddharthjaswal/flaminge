import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { env } from "@/lib/env";
import { FindClothes } from "./find-clothes";
import { Tidying } from "./tidy-offer";

export const metadata: Metadata = { title: "All your clothes" };

export default function AllClothesPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-7xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>All your clothes</h1>
      <Suspense fallback={<Loading label="Looking through your closet" />}>
        <AllClothes />
      </Suspense>
    </div>
  );
}

async function AllClothes() {
  const { closet } = await requireSession();
  const [garments, untidy] = await Promise.all([closet.garments(), closet.untidyCount()]);
  if (garments.length) {
    return (
      <Tidying untidy={env.geminiApiKey ? untidy : 0}>
        <FindClothes garments={garments} />
      </Tidying>
    );
  }
  return (
    <div className="mt-4 max-w-md">
      <p className="mb-8 text-lg">There&rsquo;s nothing in your closet yet.</p>
      <Link href="/add" className={primaryButton}>
        Add your first piece
      </Link>
    </div>
  );
}

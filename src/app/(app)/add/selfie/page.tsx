import type { Metadata } from "next";
import { Suspense } from "react";
import { screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { env } from "@/lib/env";
import { FromSelfies } from "./from-selfies";

export const metadata: Metadata = { title: "Clothes from a selfie" };
export const maxDuration = 120;

export default function SelfiePage() {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-5xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Clothes from a selfie</h1>
      <Suspense fallback={<Loading label="Getting ready" />}>
        <Selfies />
      </Suspense>
    </div>
  );
}

async function Selfies() {
  await requireSession();
  return env.geminiApiKey ? (
    <FromSelfies />
  ) : (
    <p className="mt-3 text-lg">This needs an AI key, and this copy of the app doesn&rsquo;t have one.</p>
  );
}

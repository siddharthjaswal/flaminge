import type { Metadata } from "next";
import { Suspense } from "react";
import { screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { SizesForm } from "./sizes-form";

export const metadata: Metadata = { title: "Your sizes" };

export default function SizesPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-5xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Your sizes</h1>
      <p className="mt-2 max-w-lg text-lg text-balance">
        A tape measure and two minutes, and we&rsquo;ll tell you which size to buy.
      </p>
      <Suspense fallback={<Loading label="Finding the tape measure" />}>
        <Sizes />
      </Suspense>
    </div>
  );
}

async function Sizes() {
  const { closet } = await requireSession();
  const [measured, owned, mostlyFor] = await Promise.all([closet.measured(), closet.ownedSizes(), closet.mostlyFor()]);
  return <SizesForm measured={measured} owned={owned} section={mostlyFor ?? "women"} />;
}

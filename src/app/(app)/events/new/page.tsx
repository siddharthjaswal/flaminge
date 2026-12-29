import type { Metadata } from "next";
import { Suspense } from "react";
import { screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { PlanForm } from "./plan-form";

export const metadata: Metadata = { title: "Plan an event" };

export default function NewEventPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-2xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Plan an event</h1>
      <Suspense fallback={<Loading label="Finding your people" />}>
        <Plan />
      </Suspense>
    </div>
  );
}

async function Plan() {
  const { closet } = await requireSession();
  return <PlanForm friends={await closet.friends()} />;
}

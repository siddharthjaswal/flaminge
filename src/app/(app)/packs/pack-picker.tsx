"use client";

import { useState, useTransition } from "react";
import { buyPack } from "@/app/actions";
import { alertBox, primaryButton } from "@/components/button";
import { Busy } from "@/components/loaders";
import { inRupees, type Pack, type PackId } from "@/lib/packs";

export function PackPicker({ packs, isTest }: { packs: readonly Pack[]; isTest: boolean }) {
  const [picked, setPicked] = useState<PackId>("capsule");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const pack = packs.find(({ id }) => id === picked)!;
  return (
    <div className="mt-6">
      {isTest && <p className="mb-4 bg-panel p-4">Test mode. Only you can see this, and no real money moves.</p>}
      <fieldset>
        <legend className="sr-only">Choose a pack</legend>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {packs.map(({ id, name, pictures, rupees, line }) => (
            <label
              key={id}
              className="flex cursor-pointer items-start justify-between gap-4 rounded-corner border-2 border-line bg-panel p-4 has-checked:border-title has-focus-visible:outline-3 has-focus-visible:outline-offset-2 lg:flex-col lg:p-5"
            >
              <input type="radio" name="pack" className="sr-only" checked={id === picked} onChange={() => setPicked(id)} />
              <span className="min-w-0">
                <span className="look-title block text-2xl leading-tight font-semibold text-title">{name}</span>
                <span className="mt-1 block font-semibold">{pictures} pictures</span>
                <span className="mt-1 block">{line}</span>
              </span>
              <span className="shrink-0 text-3xl font-semibold lg:mt-auto">{inRupees(rupees)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p role="alert" className={error ? `mt-4 ${alertBox}` : ""}>
        {error}
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => setError((await buyPack(picked))?.error ?? null))}
        className={`${primaryButton} mt-4 lg:max-w-md`}
      >
        {pending ? <Busy>Opening the payment page</Busy> : `Get ${pack.name} for ${inRupees(pack.rupees)}`}
      </button>
      <p className="mt-2 text-sm">
        You pay on Razorpay&rsquo;s page, by UPI, card or net banking. We never see your payment details.
      </p>
    </div>
  );
}

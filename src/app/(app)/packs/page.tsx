import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { KeepChecking } from "@/components/keep-checking";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { boughtLeft, canBuyPacks, env, picturesLeft } from "@/lib/env";
import { PACKS } from "@/lib/packs";
import { purchaseState, settleRecent } from "@/lib/purchases";
import { isUuid } from "@/lib/uuid";
import { PackPicker } from "./pack-picker";

export const metadata: Metadata = { title: "Packs" };

export default function PacksPage({ searchParams }: PageProps<"/packs">) {
  return (
    <div className="mx-auto mt-6 w-full max-w-md px-5 lg:mt-8 lg:max-w-4xl lg:px-8">
      <Suspense fallback={<Loading label="Fetching the packs" />}>
        <Packs searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Packs({ searchParams }: Pick<PageProps<"/packs">, "searchParams">) {
  const [{ bought: justBought }, { closet, userId, isAdmin }] = await Promise.all([searchParams, requireSession()]);
  const onSale = canBuyPacks(isAdmin);
  // For anyone who paid and closed the page before it sent them back here.
  if (onSale) await settleRecent(userId);
  const state = typeof justBought === "string" && isUuid(justBought) ? await purchaseState(userId, justBought) : null;
  const pictures = await closet.pictures();
  const left = picturesLeft(pictures);
  const bought = boughtLeft(pictures);
  return (
    <>
      <h1 className={screenTitle}>More of you, dressed up</h1>
      <p className="mt-2 text-lg">Pay once and use them whenever you like. They never run out, and nothing renews.</p>
      <div role="status">
        {state === "open" && (
          <p className="mt-5 bg-panel p-4 font-semibold">
            <KeepChecking />
            Waiting for Razorpay to confirm your payment. Your pictures appear here as soon as it does.
          </p>
        )}
        {state === "paid" && (
          <p className="mt-5 bg-panel p-4 text-lg font-semibold">Thank you. Your new pictures are ready.</p>
        )}
      </div>
      {left !== null && (
        <p className="mt-5 text-lg">
          You have <strong className="font-semibold">{left} {left === 1 ? "picture" : "pictures"}</strong> left
          {bought > 0 && bought < left && <>, {bought} of them bought</>}.
        </p>
      )}
      {onSale ? (
        <PackPicker packs={PACKS} isTest={env.razorpayIsTest} />
      ) : (
        <p className="mt-6 bg-panel p-4">Packs aren&rsquo;t on sale yet.</p>
      )}
      <h2 className="mt-10 text-xl font-semibold">What one picture gets you</h2>
      <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-lg">
        <li>A new look on you</li>
        <li>Four more poses of a look, or four views from all round</li>
        <li>Four stickers of you reacting, in that outfit</li>
        <li>A piece of clothing cut out and hung up. Add four together and they use only two</li>
      </ul>
      <p className="mt-3">Your free pictures are used first. One that doesn&rsquo;t work is given back.</p>
      <p className="mt-4 flex flex-wrap gap-x-6">
        <Link href="/refunds" className={`${quietButton} inline-flex items-center`}>
          Refunds
        </Link>
        <Link href="/terms" className={`${quietButton} inline-flex items-center`}>
          Terms
        </Link>
      </p>
    </>
  );
}

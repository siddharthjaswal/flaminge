import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { Invite } from "./invite";
import { WhatIsShared } from "./what-is-shared";

export const metadata: Metadata = { title: "Shared closets" };

export default function PeoplePage() {
  return (
    <div className="mx-auto mt-6 grid w-full max-w-5xl grid-cols-1 content-start gap-10 px-5 lg:mt-8 lg:grid-cols-2 lg:gap-14 lg:px-8">
      <Suspense fallback={<Loading label="Finding your people" />}>
        <People />
      </Suspense>
    </div>
  );
}

async function People() {
  const { closet } = await requireSession();
  const friends = await closet.friends();
  return (
    <>
      <div>
        <h1 className={screenTitle}>Shared closets</h1>
        <p className="mt-2 text-lg text-balance">
          Share with your partner or a friend. You see their clothes, and they see yours.
        </p>
        {friends.length > 0 && (
          <ul className="mt-6 flex flex-col gap-2">
            {friends.map(({ id, name, kind }) => (
              <li key={id}>
                <Link href={`/people/${id}`} className="flex items-center justify-between gap-4 bg-panel px-4 py-4">
                  <span className="min-w-0">
                    <span className="block truncate text-lg font-semibold">{name}</span>
                    <span className="block text-sm">{kind === "partner" ? "Partner" : "Friend"}</span>
                  </span>
                  <span aria-hidden className="font-semibold underline decoration-1 underline-offset-4">
                    Open closet
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <Invite />
        <WhatIsShared className="mt-8" />
      </div>
    </>
  );
}

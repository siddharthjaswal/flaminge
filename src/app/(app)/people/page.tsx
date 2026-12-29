import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { KIND_NAME } from "@/lib/friend-kinds";
import { Invite } from "./invite";
import { WhatIsShared } from "./what-is-shared";

export const metadata: Metadata = { title: "Your people" };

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
        <h1 className={screenTitle}>Your people</h1>
        <p className="mt-2 text-lg text-balance">
          Share closets with a bestie, your partner or a friend. Looks stay yours until you choose to show one.
        </p>
        {friends.length > 0 && (
          <ul className="mt-6 flex flex-col gap-2">
            {friends.map(({ id, name, kind }) => (
              <li key={id}>
                <Link href={`/people/${id}`} className="flex items-center justify-between gap-4 bg-panel px-4 py-4">
                  <span className="min-w-0">
                    <span className="block truncate text-lg font-semibold">{name}</span>
                    <span className="block text-sm">{KIND_NAME[kind]}</span>
                  </span>
                  <span aria-hidden className="font-semibold underline decoration-1 underline-offset-4">
                    Open closet
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {friends.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-x-6">
            <Link href="/together" className={`${quietButton} inline-flex items-center`}>
              Make a look together
            </Link>
            <Link href="/borrowing" className={`${quietButton} inline-flex items-center`}>
              Borrowed and lent
            </Link>
          </p>
        )}
      </div>
      <div>
        <Invite />
        <WhatIsShared className="mt-8" />
      </div>
    </>
  );
}

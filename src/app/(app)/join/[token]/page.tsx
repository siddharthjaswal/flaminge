import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { WhatIsShared } from "../../people/what-is-shared";
import { Accept } from "./accept";

// The link is a secret, so don't pass it on to other sites.
export const metadata: Metadata = { title: "Share closets", referrer: "no-referrer", robots: { index: false } };

export default function JoinPage({ params }: PageProps<"/join/[token]">) {
  return (
    <div className="mx-auto mt-8 w-full max-w-md px-5">
      <Suspense fallback={<Loading label="Reading the invite" />}>
        <Invitation params={params} />
      </Suspense>
    </div>
  );
}

async function Invitation({ params }: Pick<PageProps<"/join/[token]">, "params">) {
  const { token } = await params;
  const { closet } = await requireSession();
  const invite = await closet.readInvite(token);

  if (!invite || invite.isMine) {
    return (
      <>
        <h1 className={screenTitle}>{invite ? "This is your own link" : "This link has run out"}</h1>
        <p className="mt-3 mb-8 text-lg">
          {invite
            ? "Send it to the person you want to share closets with. They open it, not you."
            : "Each link works once, for 7 days. Ask them to send you a new one."}
        </p>
        <Link href="/" className={primaryButton}>
          Go to your closet
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className={`${screenTitle} text-balance`}>{invite.name} wants to share closets with you</h1>
      <p className="mt-3 text-lg">
        {{ partner: "As partners.", bestie: "As besties.", friend: "As friends." }[invite.kind]} Say yes only if you know them.
      </p>
      <WhatIsShared className="my-8" />
      <Accept token={token} />
      <Link
        href="/"
        className="mt-3 inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-4"
      >
        Not now
      </Link>
    </>
  );
}

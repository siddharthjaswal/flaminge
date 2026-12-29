import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { Contact } from "@/components/contact";
import { Loading } from "@/components/logo";
import { PublicHeader } from "@/components/public-header";
import { APP_NAME } from "@/lib/app";
import { openPoll } from "@/lib/closet";
import { env } from "@/lib/env";
import { isUuid } from "@/lib/uuid";
import { Vote } from "./vote";

type Props = PageProps<"/v/[token]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const poll = await openPoll(token);
  // Search engines shouldn't list people's looks, and other sites shouldn't learn the link.
  const hidden = { robots: { index: false, follow: false }, referrer: "no-referrer" } as const;
  const title = "Which one should I wear?";
  if (!poll) return { title, ...hidden };
  const description = "Tap the one you like best. No account needed.";
  return {
    title,
    description,
    ...hidden,
    openGraph: {
      title,
      description,
      siteName: APP_NAME,
      type: "website",
      images: [{ url: new URL(`/v/${token}/preview`, env.appUrl), width: 1200, height: 630, type: "image/jpeg" }],
    },
    twitter: { card: "summary_large_image" },
  };
}

/** Where friends vote. No account needed. */
export default function VotePage({ params }: Props) {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto mt-4 flex w-full max-w-5xl flex-1 flex-col px-5 pb-10 lg:mt-8 lg:px-8">
        <Suspense fallback={<Loading label="Laying them side by side" />}>
          <OpenVote params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function OpenVote({ params }: Pick<Props, "params">) {
  const { token } = await params;
  const [poll, jar] = await Promise.all([openPoll(token), cookies()]);
  if (!poll) {
    return (
      <div className="mx-auto mt-6 w-full max-w-md">
        <h1 className={screenTitle}>This vote is over</h1>
        <p className="mt-3 mb-8 text-lg">Votes last a week, or until whoever asked has made up their mind.</p>
        <Link href="/welcome" className={primaryButton}>
          See what {APP_NAME} is
        </Link>
      </div>
    );
  }
  const voter = jar.get("voter")?.value;
  const { mine, counts } = await poll.standing(voter && isUuid(voter) ? voter : null);
  return (
    <>
      <h1 className={`${screenTitle} text-balance`}>Which one should I wear?</h1>
      <p className="mt-2 text-lg">Tap the one you like best.</p>
      <Vote token={token} looks={poll.looks} mine={mine} counts={counts} />
      <div className="mt-12 max-w-md">
        <Link href="/welcome" className={primaryButton}>
          See your own clothes on you
        </Link>
        <p className="mt-6 text-sm">
          Made with AI. Is this a picture of you that you didn&rsquo;t agree to? Contact{" "}
          <Contact subject="Report a vote" /> and include the link.
        </p>
      </div>
    </>
  );
}

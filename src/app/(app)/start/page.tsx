import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { primaryButton, quietButton } from "@/components/button";
import { Cloth } from "@/components/cloth";
import { KeepChecking } from "@/components/keep-checking";
import { HangerRail } from "@/components/loaders";
import { Loading } from "@/components/logo";
import { LongWait } from "@/components/long-wait";
import { Scene } from "@/components/scene";
import { requireSession } from "@/lib/auth";
import type { Garment, Look } from "@/lib/closet";
import { env } from "@/lib/env";
import { firstOutfit } from "@/lib/first-outfits";
import { isTaking } from "@/lib/selfie-jobs";
import { AskForPhoto } from "./ask-for-photo";
import { PickOutfit } from "./pick-outfit";

export const metadata: Metadata = { title: "Your first look" };
// The first look and the clothes from the photo are made after the response is sent, within this limit.
export const maxDuration = 120;

/** Someone's first few minutes: one photo, an outfit of ours to try, and themselves wearing it. */
export default function StartPage({ searchParams }: PageProps<"/start">) {
  return (
    <div className="mx-auto mt-4 flex w-full max-w-5xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Turning the lights on" />}>
        <Start searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Start({ searchParams }: Pick<PageProps<"/start">, "searchParams">) {
  const { closet, userId } = await requireSession();
  // All of this is made by AI. Without a key, the closet itself is the place to start.
  if (!env.geminiApiKey) redirect("/you");
  const { pick } = await searchParams;
  const [body, looks, garments] = await Promise.all([closet.body(), closet.looks(), closet.garments()]);
  if (!body) return <AskForPhoto />;

  const first = pick ? undefined : looks.find((look) => look.sample);
  if (first?.state === "working") {
    return (
      <>
        <KeepChecking />
        <LongWait
          since={first.startedAt}
          usual={30}
          steps={["Finding your size", "Doing up the buttons", "Smoothing the creases", "Fixing the light", "Turning you to the mirror"]}
          late="Taking longer than usual. You don't have to wait here: it'll be under Looks when it's done."
        />
      </>
    );
  }
  if (first?.state === "done" && first.imageUrl) return <Reveal look={first} garments={garments} taking={isTaking(userId)} />;
  return (
    <>
      {body.cutout === "working" && <KeepChecking />}
      <PickOutfit body={body} failed={first?.state === "failed"} isFirst={!looks.some((look) => look.sample)} />
    </>
  );
}

function Reveal({ look, garments, taking }: { look: Look; garments: Garment[]; taking: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
      {taking && <KeepChecking />}
      <Scene
        lively
        src={look.imageUrl!}
        alt={`You wearing: ${look.garments[0]?.name}`}
        isCutout={look.isCutout}
        className="h-[56dvh] w-full lg:h-[calc(100dvh-12rem)] lg:min-h-120"
      />
      <div className="min-w-0 lg:pt-6">
        <h1 className="look-title text-5xl leading-none font-semibold text-title lg:text-6xl">There you are</h1>
        <p className="mt-3 text-lg">{firstOutfit(look.sample)?.line} It&rsquo;s saved under Looks.</p>
        <section aria-label="Your clothes" className="mt-9">
          {garments.length > 0 ? (
            <>
              <h2 className="text-3xl font-semibold">Your clothes are up, too</h2>
              <p className="mt-2">We took these off your back. Nothing to iron, nothing to photograph.</p>
              <div className="rails relative mt-5">
                <div aria-hidden className="absolute inset-x-0 top-3 h-1 bg-rail" />
                <ul className="relative flex items-start gap-2 overflow-x-auto pt-2 pb-3">
                  {garments.map((garment) => (
                    <li key={garment.id} className="arrive w-34 shrink-0 text-center lg:w-38">
                      <Cloth garment={garment} onRail eager />
                      <Link
                        href={`/clothes/${garment.id}`}
                        className="mt-2 inline-flex min-h-11 items-center leading-snug font-semibold underline decoration-1 underline-offset-4"
                      >
                        {garment.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : taking ? (
            <HangerRail className="bg-panel px-4 py-8">Now hanging up what you had on in your photo</HangerRail>
          ) : (
            <>
              <h2 className="text-3xl font-semibold">Now your own clothes</h2>
              <p className="mt-2">Pile a few on the bed and photograph each one. Any angle will do.</p>
            </>
          )}
        </section>
        <div className="mt-7 max-w-md">
          <Link href={garments.length || taking ? "/" : "/add"} className={primaryButton}>
            {garments.length || taking ? "Open my closet" : "Add clothes"}
          </Link>
          <p className="mt-2 flex flex-wrap gap-x-6">
            <Link href="/start?pick=1" className={`${quietButton} inline-flex items-center`}>
              Try another outfit
            </Link>
            <Link href={`/looks/${look.id}`} className={`${quietButton} inline-flex items-center`}>
              Share this look
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

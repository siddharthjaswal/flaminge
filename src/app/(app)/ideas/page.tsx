import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { EmptyRail } from "@/components/empty-rail";
import { KeepChecking } from "@/components/keep-checking";
import { Loading } from "@/components/logo";
import { BackdropSwitch } from "@/components/scene";
import { requireSession } from "@/lib/auth";
import type { Idea, Look } from "@/lib/closet";
import { env } from "@/lib/env";
import { occasionName } from "@/lib/occasions";
import { coversYou } from "@/lib/outfit";
import { IdeaCard } from "./idea-card";
import { PicksBoard } from "./picks-board";

export const metadata: Metadata = { title: "Ideas" };
// Try-ons started here finish after the response is sent, within this limit.
export const maxDuration = 120;

export default function IdeasPage() {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-7xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>What&rsquo;s the occasion?</h1>
      <Suspense fallback={<Loading label="Looking through your closet" />}>
        <Ideas />
      </Suspense>
    </div>
  );
}

async function Ideas() {
  const { closet } = await requireSession();
  const [owned, pieces, { last, ideas }, looks, body, diary, opinions] = await Promise.all([
    closet.garments(),
    closet.styleCloset(),
    closet.ideas(),
    closet.looks(),
    closet.body(),
    closet.diary(),
    closet.opinions(),
  ]);
  const kinds = owned.map((g) => g.category);
  if (!coversYou(kinds)) {
    const need = kinds.includes("top") ? "bottom" : kinds.includes("bottom") ? "top" : null;
    return (
      <EmptyRail>
        <p className="mb-6 text-lg">
          {need
            ? `Add a ${need} and we can start putting outfits together from your own clothes.`
            : "Add a top and a bottom, and we can start putting outfits together from your own clothes."}
        </p>
        <Link href={`/add${need ? `?kind=${need}` : ""}`} className={primaryButton}>
          {need ? `Add a ${need}` : "Add clothes"}
        </Link>
      </EmptyRail>
    );
  }

  const bodyUrl = body?.isCutout ? body.imageUrl : null;
  // This exact outfit, already tried on in the photo they use now.
  const tried = (idea: Idea): Look | null =>
    looks.find(
      (l) =>
        body &&
        l.madeAt >= body.since &&
        l.garments.length === idea.garments.length &&
        idea.garments.every((g) => l.garments.some((w) => w.id === g.id)),
    ) ?? null;
  const cards = ideas.map((idea) => ({ idea, look: tried(idea) }));
  const fresh = cards.filter(({ idea }) => !idea.saved || idea.ask.occasion === last?.ask.occasion);
  const saved = cards.filter((card) => !fresh.includes(card));
  const grid = "mt-5 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <>
      {cards.some(({ look }) => look?.state === "working") && <KeepChecking />}
      <PicksBoard
        pieces={pieces}
        garments={owned}
        looks={looks.filter((l) => body && l.madeAt >= body.since)}
        hasPhoto={Boolean(body)}
        bodyUrl={bodyUrl}
        last={last?.ask ?? null}
        shown={fresh.map(({ idea }) => idea.id).join()}
        diary={diary}
        opinions={opinions}
        hasStylist={Boolean(env.geminiApiKey)}
      >

      {last && fresh.length > 0 && (
        <section id="ideas" className="mt-10 scroll-mt-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-3xl font-semibold">From the stylist: {occasionName(last.ask.occasion).toLowerCase()}</h2>
            {cards.some(({ look }) => look?.isCutout) && <BackdropSwitch className="w-full sm:w-80" />}
          </div>
          <ul className={grid}>
            {fresh.map(({ idea, look }) => (
              <li key={idea.id}>
                <IdeaCard idea={idea} look={look} hasPhoto={Boolean(body)} bodyUrl={bodyUrl} />
              </li>
            ))}
          </ul>
          {last.missing && (
            <p className="mt-10 max-w-2xl bg-panel px-5 py-4 text-lg">
              <strong className="font-semibold">Worth adding: {last.missing.name.toLowerCase()}.</strong>{" "}
              {last.missing.why}{" "}
              <a
                href={`https://www.google.com/search?${new URLSearchParams({ tbm: "shop", q: last.missing.name })}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold whitespace-nowrap underline decoration-1 underline-offset-4"
              >
                Find one
              </a>
            </p>
          )}
        </section>
      )}

      {saved.length > 0 && (
        <section className="mt-14">
          <h2 className="text-3xl font-semibold">Saved for later</h2>
          <ul className={grid}>
            {saved.map(({ idea, look }) => (
              <li key={idea.id}>
                <IdeaCard idea={idea} look={look} hasPhoto={Boolean(body)} bodyUrl={bodyUrl} showOccasion />
              </li>
            ))}
          </ul>
        </section>
      )}
      </PicksBoard>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { DeleteLook, Heart } from "@/components/look-buttons";
import { KeepChecking } from "@/components/keep-checking";
import { LongWait } from "@/components/long-wait";
import { Loading } from "@/components/logo";
import { Photo } from "@/components/photo";
import { Scene } from "@/components/scene";
import { PieceRow } from "@/components/piece-row";
import { requireSession } from "@/lib/auth";
import type { Look } from "@/lib/closet";
import { WearButton } from "@/components/wear-button";
import { env } from "@/lib/env";
import { lookName } from "@/lib/look-name";
import { isUuid } from "@/lib/uuid";
import { AudiencePicker } from "./audience";
import { ShareLook } from "./share";
import { TryAgain } from "./status";
import { LookStage, ShowingProvider } from "./views";

export const metadata: Metadata = { title: "Look" };
export const maxDuration = 120;

export default function LookPage({ params }: PageProps<"/looks/[id]">) {
  return (
    <div className="mx-auto mt-4 flex w-full max-w-5xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Opening your look" />}>
        <LookDetail params={params} />
      </Suspense>
    </div>
  );
}

async function LookDetail({ params }: Pick<PageProps<"/looks/[id]">, "params">) {
  const { id } = await params;
  const { closet } = await requireSession();
  const look = isUuid(id) ? (await closet.looks(id))[0] : undefined;
  if (!look) notFound();

  if (look.state === "working") {
    const body = await closet.body();
    return (
      <>
        <KeepChecking />
        <LongWait
          since={look.startedAt}
          usual={20}
          steps={["Taking your clothes off the rail", "Doing up the buttons", "Smoothing the creases", "Fixing the light", "One last look in the mirror"]}
          late="Taking longer than usual. You don't have to wait here: it'll be under Looks when it's done."
        >
          {body?.isCutout && look.garments.length > 0 && (
            <Scene src={body.imageUrl} alt="You" isCutout wearing={look.garments} className="h-[48dvh] w-full max-w-md" />
          )}
        </LongWait>
      </>
    );
  }

  if (look.state === "failed" || !look.imageUrl) {
    return (
      <div className="mx-auto mt-4 w-full max-w-md">
        <h1 className={screenTitle}>That look didn&rsquo;t work</h1>
        <p className="mt-3 mb-6 text-lg">{look.error ?? "It took too long to finish."}</p>
        {look.garments.length > 0 && <TryAgain garmentIds={look.garments.map((g) => g.id)} />}
        <DeleteLook lookId={look.id} failed />
        <Pieces look={look} />
      </div>
    );
  }

  const name = lookName(look.garments);
  // Without an AI key there's nothing to draw them with.
  const [views, friends, lovedBy] = await Promise.all([
    look.isCutout && env.geminiApiKey ? closet.lookViews(look.id) : [],
    closet.friends(),
    closet.lovedBy(look.id),
  ]);
  return (
    <ShowingProvider>
      {views.some((v) => v.state === "working") && <KeepChecking />}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
        {look.isCutout ? (
          <LookStage
            lookId={look.id}
            name={name}
            front={{ imageUrl: look.imageUrl, thumbUrl: look.thumbUrl }}
            views={views}
          />
        ) : (
          <Photo
            src={look.imageUrl}
            alt={`You wearing ${name}`}
            className="mx-auto h-auto max-h-[calc(100dvh-10rem)] w-auto max-w-full self-start"
          />
        )}
        <div className="lg:pt-4">
          <div className="flex items-start justify-between gap-4">
            <h1 className={`${screenTitle} text-balance`}>{name}</h1>
            <Heart lookId={look.id} name={name} on={look.favourite} className="shrink-0" />
          </div>
          <p className="mt-3">
            {look.isSample
              ? "This is a sample layout, not a real try-on. Add a Gemini API key to see the clothes on you."
              : "Made with AI. It shows the style, not how the size will fit."}
          </p>
          <Pieces look={look} />
          <AudiencePicker
            lookId={look.id}
            audience={look.audience}
            hasFriends={friends.length > 0}
            lovedBy={lovedBy}
          />
          <div className="mt-8 flex flex-col gap-3">
            <Link href="/" className={primaryButton}>
              Try another outfit
            </Link>
            {!look.isSample && (
              <ShareLook
                lookId={look.id}
                name={name}
                canLink={look.canLink}
                link={look.shareToken && new URL(`/s/${look.shareToken}`, env.appUrl).href}
                kinds={[
                  ...(look.isCutout ? (["half", "full"] as const) : []),
                  ...(look.garments.every((g) => g.isCutout) ? (["clothes"] as const) : []),
                ]}
              />
            )}
            {!look.garments.some((g) => g.wished) && look.garments.length > 0 && (
              <WearButton garmentIds={look.garments.map((g) => g.id)} lookId={look.id} className="self-start" />
            )}
            <DeleteLook lookId={look.id} />
          </div>
        </div>
      </div>
    </ShowingProvider>
  );
}

function Pieces({ look }: { look: Look }) {
  return (
    <ul className="mt-6 flex flex-col gap-2">
      {look.garments.map((g) => (
        <li key={g.id}>
          <PieceRow garment={g} />
        </li>
      ))}
    </ul>
  );
}

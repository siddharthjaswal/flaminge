import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { DeleteLook, Heart } from "@/components/look-buttons";
import { KeepChecking } from "@/components/keep-checking";
import { LongWait } from "@/components/long-wait";
import { LookOpening } from "@/components/look-link";
import { Photo } from "@/components/photo";
import { requireSession } from "@/lib/auth";
import type { Look } from "@/lib/closet";
import { WearButton } from "@/components/wear-button";
import { env } from "@/lib/env";
import { lookName } from "@/lib/look-name";
import { addPrices } from "@/lib/style/diary";
import { isUuid } from "@/lib/uuid";
import { AudiencePicker } from "./audience";
import { ShareLook } from "./share";
import { TryAgain } from "./status";
import { LookStage, ShowingProvider } from "./views";

export const metadata: Metadata = { title: "Look" };
export const maxDuration = 120;

export default function LookPage({ params, searchParams }: PageProps<"/looks/[id]">) {
  return (
    <div className="mx-auto mt-4 flex w-full max-w-5xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<LookOpening />}>
        <LookDetail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LookDetail({ params, searchParams }: PageProps<"/looks/[id]">) {
  const [{ id }, { view }] = await Promise.all([params, searchParams]);
  const start = typeof view === "string" && isUuid(view) ? view : null;
  const { closet } = await requireSession();
  const look = isUuid(id) ? (await closet.looks(id))[0] : undefined;
  if (!look) notFound();

  if (look.state === "working") {
    return (
      <>
        <KeepChecking />
        <LongWait
          since={look.startedAt}
          usual={30}
          steps={["Taking your clothes off the rail", "Doing up the buttons", "Smoothing the creases", "Fixing the light", "One last look in the mirror"]}
          late="Taking longer than usual. You don't have to wait here: it'll be under Looks when it's done."
        />
      </>
    );
  }

  if (look.state === "failed" || !look.imageUrl) {
    return (
      <div className="mx-auto mt-4 w-full max-w-md">
        <h1 className={screenTitle}>That look didn&rsquo;t work</h1>
        <p className="mt-3 mb-6 text-lg">{look.error ?? "It took too long to finish."}</p>
        {look.sample ? (
          <Link href="/start?pick=1" className={primaryButton}>
            Pick an outfit again
          </Link>
        ) : (
          look.garments.length > 0 && <TryAgain garmentIds={look.garments.map((g) => g.id)} />
        )}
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
  const first = views.some((v) => v.pictures.some((p) => p.id === start)) ? start : null;
  return (
    <ShowingProvider key={first} start={first}>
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
            <h1 className="look-title text-4xl leading-[1.08] font-semibold text-balance text-title lg:text-5xl">{name}</h1>
            <Heart lookId={look.id} name={name} on={look.favourite} className="shrink-0" />
          </div>
          <Pieces look={look} />
          <p className="mt-4">
            {look.isSample
              ? "This is a sample layout, not a real try-on. Add a Gemini API key to see the clothes on you."
              : "Made with AI. It shows the style, not how the size will fit."}
          </p>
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
                canSend={look.canSend}
                reactions={views.flatMap((v) => (v.kind === "stickers" ? v.pictures.map((p) => p.id) : []))}
                link={look.shareToken && new URL(`/s/${look.shareToken}`, env.appUrl).href}
                kinds={[
                  ...(look.isCutout ? (["half", "full"] as const) : []),
                  ...(!look.sample && look.garments.every((g) => g.isCutout) ? (["clothes"] as const) : []),
                ]}
              />
            )}
            {!look.sample && !look.garments.some((g) => g.wished) && look.garments.length > 0 && (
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
  if (look.sample) {
    return (
      <div className="mt-6 flex items-center gap-4 border-y border-line py-3">
        <span className="block size-20 shrink-0 rounded-small bg-panel p-1.5">
          <Photo src={look.garments[0].imageUrl} alt="" className="h-full w-full object-contain" />
        </span>
        <p>One of ours, lent to you for your first look. It isn&rsquo;t in your closet.</p>
      </div>
    );
  }
  const total = addPrices(look.garments.map((g) => g.price));
  return (
    <>
      <ul className="mt-6 border-t border-line">
        {look.garments.map((g) => (
          <li key={g.id} className="border-b border-line">
            <Link href={`/clothes/${g.id}`} className="group flex items-center gap-4 py-3">
              <span className="block size-16 shrink-0 rounded-small bg-panel p-1.5 lg:size-20">
                <Photo src={g.imageUrl} alt="" className={`h-full w-full ${g.isCutout ? "cloth object-contain" : "object-cover"}`} />
              </span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block text-lg font-semibold underline-offset-4 group-hover:underline">{g.name}</span>
                {g.note && <span className="block">{g.note}</span>}
              </span>
              {g.price && <span className="shrink-0 text-lg">{g.price}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {total && (
        <p className="mt-3 flex items-baseline justify-between">
          <span>Everything together</span>
          <span className="font-display text-4xl text-title">{total}</span>
        </p>
      )}
    </>
  );
}

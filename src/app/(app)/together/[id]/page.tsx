import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { KeepChecking } from "@/components/keep-checking";
import { Loading } from "@/components/logo";
import { LongWait } from "@/components/long-wait";
import { PieceRow } from "@/components/piece-row";
import { BackdropSwitch, Scene } from "@/components/scene";
import { requireSession } from "@/lib/auth";
import type { Together } from "@/lib/closet";
import { env } from "@/lib/env";
import { isOccasion, occasionName } from "@/lib/occasions";
import { isUuid } from "@/lib/uuid";
import { Leave, Make, SendInvite, TogetherSticker } from "./buttons";
import { PickOutfit } from "./pick-outfit";

export const metadata: Metadata = { title: "A look together" };
export const maxDuration = 120;

export default function TogetherLookPage({ params }: PageProps<"/together/[id]">) {
  return (
    <div className="mx-auto mt-4 flex w-full max-w-5xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Gathering everyone" />}>
        <TogetherLook params={params} />
      </Suspense>
    </div>
  );
}

const LIST = new Intl.ListFormat("en-GB");

async function TogetherLook({ params }: Pick<PageProps<"/together/[id]">, "params">) {
  const { id } = await params;
  const { closet } = await requireSession();
  const [[look], garments, body] = await Promise.all([
    isUuid(id) ? closet.togethers(id) : [],
    closet.garments(),
    closet.body(),
  ]);
  if (!look) notFound();

  if (look.state === "working") {
    return (
      <>
        <KeepChecking />
        <LongWait
          since={look.startedAt}
          usual={20}
          steps={["Getting everyone dressed", "Fighting over the mirror", "Squeezing into the frame", "One more, someone blinked"]}
          late="Taking longer than usual. You don't have to wait here: it'll be under Looks, Together when it's done."
        />
      </>
    );
  }

  const others = look.members.filter((m) => !m.isMe);
  const waitingFor = others.filter((m) => !m.ready);
  const iAmReady = look.members.some((m) => m.isMe && m.ready);
  const names = LIST.format(others.map((m) => m.name));
  const occasion = isOccasion(look.occasion) ? occasionName(look.occasion) : "A look";
  const wearing = garments.filter((g) => look.mine.includes(g.id));

  return (
    <div className={look.imageUrl ? "grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-14" : "w-full max-w-2xl"}>
      {look.imageUrl && (
        <div>
          <Scene
            src={look.imageUrl}
            alt={`You and ${names} together`}
            isCutout
            className="aspect-square w-full lg:aspect-auto lg:h-[calc(100dvh-14rem)] lg:min-h-100"
          />
          <BackdropSwitch className="mt-3" />
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-8">
        <div>
          <h1 className={`${screenTitle} text-balance`}>
            {occasion}, with {names}
          </h1>
          {look.imageUrl && <p className="mt-3">Made with AI. Only the people in it can see it here.</p>}
        </div>

        {!iAmReady && !look.isMine && (
          <p className="text-lg">
            {look.starter} wants you in this picture. If you say yes, Google&rsquo;s AI gets your photo, the clothes you
            pick and your height if you&rsquo;ve added it, and {names} will see the result. Say yes only if you&rsquo;re happy with that.
          </p>
        )}

        {iAmReady && <Members look={look} />}
        {look.state === "failed" && <p role="alert">That one didn&rsquo;t work, and the picture was given back.</p>}

        {iAmReady && (
          <div className="flex flex-col gap-3">
            {look.imageUrl && <TogetherSticker id={look.id} version={look.imageUrl} name={`${occasion} with ${names}`} />}
            {look.canMake ? (
              <Make id={look.id} again={Boolean(look.imageUrl)} enabled={Boolean(env.geminiApiKey)} />
            ) : (
              waitingFor.length > 0 && <SendInvite link={new URL(`/together/${look.id}`, env.appUrl).href} />
            )}
            {!look.isMine && !waitingFor.length && !look.imageUrl && (
              <p>Everyone&rsquo;s ready. {look.starter} can make the picture now.</p>
            )}
          </div>
        )}

        {!body ? (
          <p>
            You need a photo of yourself first.{" "}
            <Link href="/you" className={quietButton}>
              Add your photo
            </Link>
          </p>
        ) : iAmReady ? (
          <details>
            <summary className="min-h-11 font-semibold">You&rsquo;re wearing {LIST.format(wearing.map((g) => g.name)) || "nothing yet"}</summary>
            <ul className="mb-6 flex flex-col gap-2">
              {wearing.map((g) => (
                <li key={g.id}>
                  <PieceRow garment={g} />
                </li>
              ))}
            </ul>
            <PickOutfit id={look.id} garments={garments} picked={look.mine} />
          </details>
        ) : (
          <PickOutfit id={look.id} garments={garments} picked={look.mine} />
        )}

        <Leave id={look.id} hasPicture={Boolean(look.imageUrl)} isMine={look.isMine} />
      </div>
    </div>
  );
}

function Members({ look }: { look: Together }) {
  return (
    <ul className="flex flex-col gap-2">
      {look.members.map((m) => (
        <li key={m.id} className="flex justify-between gap-4 bg-panel px-4 py-3">
          <span className="font-semibold">{m.isMe ? "You" : m.name}</span>
          <span>{m.ready ? "Ready" : "Still choosing"}</span>
        </li>
      ))}
    </ul>
  );
}

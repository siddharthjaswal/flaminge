import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { FriendLooks } from "@/components/friend-looks";
import { Hanger } from "@/components/hanger";
import { Heart } from "@/components/look-buttons";
import { EmptyRail } from "@/components/empty-rail";
import { KeepChecking } from "@/components/keep-checking";
import { NewPoses } from "@/components/new-poses";
import { HangerRail } from "@/components/loaders";
import { Loading } from "@/components/logo";
import { LookLink, LookPicture } from "@/components/look-link";
import { Photo } from "@/components/photo";
import { BackdropSwitch, Scene } from "@/components/scene";
import { TogetherInvites } from "@/components/together-invites";
import { requireSession } from "@/lib/auth";
import type { Look } from "@/lib/closet";
import { lookName } from "@/lib/look-name";
import { env } from "@/lib/env";
import { spreadPoses } from "@/lib/poses";

export const metadata: Metadata = { title: "Looks" };

export default function LooksPage({ searchParams }: PageProps<"/looks">) {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-7xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Getting your looks" />}>
        <Looks searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Looks({ searchParams }: Pick<PageProps<"/looks">, "searchParams">) {
  const { closet } = await requireSession();
  const { show } = await searchParams;
  const onlyFavourites = show === "favourites";
  const [looks, friends, togethers, events] = await Promise.all([
    closet.looks(undefined, onlyFavourites),
    closet.friends(),
    closet.togethers(),
    closet.events(),
  ]);
  const tabs = (
    <>
      <nav aria-label="Which looks" className="mt-4 -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:px-0">
        <Show href="/looks" current={!onlyFavourites && show !== "friends"}>
          Yours
        </Show>
        {(onlyFavourites || looks.some((look) => look.favourite)) && (
          <Show href="/looks?show=favourites" current={onlyFavourites}>
            Favourites
          </Show>
        )}
        {friends.length > 0 && (
          <>
            <Show href="/looks?show=friends" current={show === "friends"}>
              From friends
            </Show>
            <Show href="/together" current={false}>
              Together
            </Show>
            <Show href="/events" current={false}>
              Events
            </Show>
          </>
        )}
      </nav>
      <TogetherInvites togethers={togethers} events={events} className="mt-4 max-w-2xl" />
    </>
  );
  const hasTabs = friends.length > 0 || onlyFavourites || looks.some((look) => look.favourite);

  if (show === "friends") {
    const theirs = await closet.friendLooks();
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className={screenTitle}>Looks from friends</h1>
          {theirs.some((look) => look.isCutout) && <BackdropSwitch className="w-full sm:w-80" />}
        </div>
        {tabs}
        {theirs.length ? (
          <FriendLooks looks={theirs} showName />
        ) : (
          <p className="mt-6 max-w-md text-lg">
            Nobody has shown you a look yet. Open one of yours and choose who can see it, to get things going.
          </p>
        )}
      </>
    );
  }

  if (!looks.length && !onlyFavourites) {
    return (
      <>
        <h1 className={screenTitle}>Your looks</h1>
        {hasTabs && tabs}
        <EmptyRail>
          <p className="mb-6 text-lg">Outfits you try on are kept here, so you can compare them later.</p>
          <Link href="/" className={primaryButton}>
            Go to your closet
          </Link>
        </EmptyRail>
      </>
    );
  }
  const { shown, draw } = spreadPoses(looks);
  const posing = looks.some((look) => look.posing);
  return (
    <>
      {(posing || looks.some((look) => look.state === "working")) && <KeepChecking />}
      {draw.length > 0 && !onlyFavourites && env.geminiApiKey && <NewPoses />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={screenTitle}>Your looks</h1>
        {looks.some((look) => look.isCutout) && <BackdropSwitch className="w-full sm:w-80" />}
      </div>
      {hasTabs && tabs}
      <p role="status" className={posing ? "mt-4" : ""}>
        {posing && "Some of these stood alike, so new poses are on their way. They don\u2019t use up your pictures."}
      </p>
      {!looks.length && <p className="mt-6 text-lg">No favourites yet. Tap the heart on a look to keep it here.</p>}
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
        {looks.map((look, i) => (
          // The newest look gets the most room.
          <li key={look.id} className={`relative ${i ? "" : "col-span-2 lg:row-span-2"}`}>
            <LookCard look={look} big={!i} stance={shown.get(look.id)} />
            {look.state === "done" && (
              <Heart
                lookId={look.id}
                name={lookName(look.garments)}
                on={look.favourite}
                className="absolute top-2 right-2"
              />
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function Show({ href, current, children }: { href: string; current: boolean; children: string }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="flex min-h-11 shrink-0 items-center rounded-pill bg-panel px-4 aria-[current=page]:bg-pick aria-[current=page]:font-semibold aria-[current=page]:text-on-pick"
    >
      {children}
    </Link>
  );
}

const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

function LookCard({ look, big, stance }: { look: Look; big: boolean; stance?: Look["stances"][number] }) {
  const name = lookName(look.garments);
  const frame = big
    ? "aspect-[4/5] w-full lg:aspect-auto lg:h-[calc(100dvh-16.5rem)] lg:min-h-120"
    : "aspect-[3/4] w-full";
  const src = big ? stance?.imageUrl : stance?.thumbUrl;
  return (
    <LookLink
      look={src ? { id: look.id, src, isCutout: look.isCutout } : null}
      href={`/looks/${look.id}${stance?.id ? `?view=${stance.id}` : ""}`}
      className="group block"
    >
      {look.state === "done" && src ? (
        <LookPicture id={look.id}>
          <Scene src={src} alt="" isCutout={look.isCutout} className={frame} />
        </LookPicture>
      ) : (
        <span className={`flex flex-col items-center justify-center gap-3 bg-panel ${frame}`}>
          {look.state === "working" ? (
            <HangerRail className="px-2">Getting dressed</HangerRail>
          ) : (
            <>
              <Hanger className="w-20" />
              Didn&rsquo;t work
            </>
          )}
        </span>
      )}
      <span className="mt-3 flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span
            className={`line-clamp-2 leading-snug font-semibold group-hover:underline ${big ? "text-xl" : ""} underline-offset-4`}
          >
            {name}
          </span>
          <span className="block text-sm">{DAY.format(look.madeAt)}</span>
        </span>
        <span aria-hidden className={`shrink-0 gap-1 ${big ? "flex" : "hidden lg:flex"}`}>
          {look.garments.slice(0, big ? 4 : 2).map((g) => (
            <Photo
              key={g.id}
              src={g.imageUrl}
              alt=""
              className={`${big ? "size-14" : "size-10"} ${g.isCutout ? "cloth object-contain" : "object-cover"}`}
            />
          ))}
        </span>
      </span>
    </LookLink>
  );
}

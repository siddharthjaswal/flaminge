import { Suspense } from "react";
import { screenTitle } from "@/components/button";
import { DressingRoom } from "@/components/dressing-room";
import { GettingStarted } from "@/components/getting-started";
import { Hanger } from "@/components/hanger";
import { Loading } from "@/components/logo";
import { Sunset } from "@/components/sunset";
import { TogetherInvites } from "@/components/together-invites";
import { requireSession } from "@/lib/auth";
import { env, picturesLeft } from "@/lib/env";
import { isUuid } from "@/lib/uuid";
import { FriendLinks } from "./people/friend-links";

// Try-ons started here finish after the response is sent, within this limit.
export const maxDuration = 120;

export default function ClosetPage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<Loading label="Opening your closet" />}>
      <Closet searchParams={searchParams} />
    </Suspense>
  );
}

async function Closet({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { closet } = await requireSession();
  const { try: wishId, wear } = await searchParams;
  const [owned, body, looks, uncut, used, trying, friends, togethers, events, loans, pieces, diary, opinions] = await Promise.all([
    closet.garments(),
    closet.body(),
    closet.looks(),
    closet.uncut(),
    closet.picturesUsed(),
    typeof wishId === "string" && isUuid(wishId) ? closet.notYetMine(wishId) : null,
    closet.friends(),
    closet.togethers(),
    closet.events(),
    closet.loans(),
    closet.stylePieces(),
    closet.diary(),
    closet.opinions(),
  ]);
  // A wish or a friend's piece being styled hangs among the clothes they own.
  const garments = trying ? [trying, ...owned] : owned;
  // An idea being changed: its pieces start out picked.
  const wearing = String(wear ?? "").split(",");
  const start = garments.filter((g) => wearing.includes(g.id));
  if (garments.length) {
    // Only looks made from the current photo, or an old haircut would show up in the mirror.
    const worn = looks.flatMap(({ state, imageUrl, isCutout, madeAt, garments }) =>
      state === "done" && imageUrl && body && madeAt >= body.since
        ? [{ garmentIds: garments.map((g) => g.id), imageUrl, isCutout }]
        : [],
    );
    // Next.js keeps visited pages alive, so remount when the closet changes or old picks would linger.
    const key = [...garments, ...start].map((g) => g.id).join();
    return (
      <>
        <FriendLinks friends={friends} pieces={owned.length} />
        <TogetherInvites togethers={togethers} events={events} loans={loans} className="mx-auto mt-3 w-full max-w-7xl px-5 lg:px-8" />
        {/* Not while a wish or a friend's piece is being styled: that's a visit with a purpose. */}
        {!trying && (
          <GettingStarted
            owned={owned.map((g) => g.category)}
            hasPhoto={Boolean(body)}
            className="mx-auto mt-3 w-full max-w-7xl px-5 lg:px-8"
          />
        )}
        <DressingRoom
          key={key}
          {...{ garments, body, worn, trying, start, diary, opinions }}
          pieces={pieces.filter((p) => !p.wished || p.id === trying?.id)}
          uncut={env.geminiApiKey ? uncut.length : 0}
          left={picturesLeft(used)}
        />
      </>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <FriendLinks friends={friends} pieces={owned.length} />
      <TogetherInvites togethers={togethers} events={events} loans={loans} className="mx-auto mt-3 w-full max-w-7xl px-5 lg:px-8" />
      <div aria-hidden className="relative mt-4 flex h-[min(38dvh,20rem)] justify-center gap-10 overflow-hidden pt-2">
        <Sunset className="absolute inset-x-0 top-3.5 h-[calc(100%-0.875rem)] w-full" />
        <div className="room absolute inset-x-0 top-3.5 bottom-0">
          <div className="room-picture empty-room absolute inset-0" />
        </div>
        <div className="absolute inset-x-0 top-3 h-1 bg-rail" />
        {[0, 1, 2].map((i) => (
          <Hanger key={i} onRail className="relative h-fit w-20 shrink-0" />
        ))}
      </div>
      <div className="mx-auto mt-8 w-full max-w-md px-5">
        <h1 className={`${screenTitle} text-balance`}>Your closet is empty</h1>
        <p className="mt-4 mb-6 text-lg">Three things, and you&rsquo;ll see yourself dressed before you get dressed.</p>
        <GettingStarted owned={[]} hasPhoto={Boolean(body)} />
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { wearToEvent } from "@/app/actions";
import { alertBox, quietButton } from "@/components/button";
import { Dialog } from "@/components/dialog";
import { FlatLay } from "@/components/flat-lay";
import { Busy } from "@/components/loaders";
import { WearButton } from "@/components/wear-button";
import { PickOutfit } from "@/components/pick-outfit";
import type { EventRoom, Garment, RoomPiece } from "@/lib/closet";
import { isOccasion } from "@/lib/occasions";
import { customOf, takenColours, twins } from "@/lib/style/events";
import { topPicks } from "@/lib/style/picks";
import type { StylePiece } from "@/lib/style/score";
import { learn, type Opinions } from "@/lib/style/taste";

type Props = { room: EventRoom; garments: Garment[]; pieces: StylePiece[]; opinions: Opinions };
const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const laid = (pieces: RoomPiece[]) => pieces.map((p) => ({ ...p, isCutout: true }));

export function Parts({ room, garments, pieces, opinions }: Props) {
  return (
    <div className="mt-8 flex flex-col gap-14">
      {room.parts.map((part) => (
        <PartRow key={part.id} {...{ room, part, garments, pieces, opinions }} />
      ))}
    </div>
  );
}

/** One part of the event: everyone's outfit side by side, and help with yours. */
function PartRow({ room, part, garments, pieces, opinions }: Props & { part: EventRoom["parts"][number] }) {
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const custom = customOf(part.name);
  const mine = part.outfits.find((o) => o.userId === room.me);
  const others = useMemo(
    () =>
      part.outfits.flatMap((o) => {
        const guest = room.guests.find((g) => g.id === o.userId);
        return guest && o.userId !== room.me ? [{ id: o.userId, name: guest.name, pieces: o.pieces }] : [];
      }),
    [part, room],
  );
  // Nobody wants the same outfit twice in a weekend either.
  const elsewhere = useMemo(
    () => room.parts.flatMap((p) => (p.id === part.id ? [] : p.outfits.filter((o) => o.userId === room.me).map((o) => o.pieces.map((x) => x.id)))),
    [room, part],
  );
  const picks = useMemo(() => {
    const worn = Object.fromEntries(elsewhere.flat().map((id) => [id, 2]));
    const occasion = isOccasion(part.occasion) ? part.occasion : "party";
    return topPicks(pieces, { occasion, weather: "mild", favour: custom?.favour, avoid: takenColours(others), wornDaysAgo: worn, taste: learn(pieces, opinions) }, 3, elsewhere);
  }, [pieces, part, custom, others, elsewhere, opinions]);
  const same = mine ? twins(mine.pieces, others) : [];
  const wear = (ids: string[]) => startTransition(async () => setError((await wearToEvent(part.id, ids))?.error ?? null));
  const friends = others.filter((o) => room.guests.find((g) => g.id === o.id)?.isFriend);

  return (
    <section aria-label={part.name}>
      <header className="flex flex-wrap items-baseline gap-x-4">
        <h2 className="text-3xl font-semibold">{part.name}</h2>
        {part.day && <p className="text-lg">{DAY.format(new Date(`${part.day}T12:00:00Z`))}</p>}
      </header>
      {custom && <p className="mt-1 max-w-xl">{custom.tip}</p>}

      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
        <li>
          {mine ? (
            <>
              <FlatLay garments={laid(mine.pieces)} className="aspect-[4/5] w-full" />
              <p className="mt-2 font-semibold">You</p>
              <p className="flex flex-wrap gap-x-4">
                <button type="button" onClick={() => setPicking(true)} className={quietButton}>
                  Change
                </button>
                <button type="button" disabled={pending} onClick={() => wear([])} className={quietButton}>
                  Clear
                </button>
                {part.day && (
                  <WearButton key={[part.day, ...mine.pieces.map((p) => p.id)].join()} garmentIds={mine.pieces.map((p) => p.id)} lookId={null} day={part.day} />
                )}
              </p>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="flex aspect-[4/5] w-full items-center justify-center rounded-corner border-2 border-dashed border-ink px-3 text-center font-semibold"
              >
                Pick your outfit
              </button>
              <p className="mt-2 font-semibold">You</p>
            </>
          )}
        </li>
        {room.guests
          .filter((g) => g.joined && g.id !== room.me)
          .map((g) => {
            const outfit = others.find((o) => o.id === g.id);
            return (
              <li key={g.id}>
                {outfit ? (
                  <FlatLay garments={laid(part.outfits.find((o) => o.userId === g.id)!.pieces)} className="aspect-[4/5] w-full" />
                ) : (
                  <div className="flex aspect-[4/5] w-full items-center justify-center bg-panel px-3 text-center text-sm">Still choosing</div>
                )}
                <p className="mt-2 font-semibold">{g.name}</p>
              </li>
            );
          })}
      </ul>

      {same.length > 0 && (
        <p className="mt-4 max-w-xl bg-panel px-4 py-3">
          You and {same[0].name} are both in {same[0].colour}. Lovely if it&rsquo;s on purpose. If not, one of these isn&rsquo;t.
        </p>
      )}
      {mine && friends.length > 0 && (
        <p className="mt-2">
          <Link href={`/together/new?with=${friends[0].id}`} className={`${quietButton} inline-flex items-center`}>
            See you and {friends[0].name} together
          </Link>
        </p>
      )}

      {(!mine || same.length > 0) && picks.length > 0 && (
        <div className="mt-6">
          <h3 className="font-semibold">From your closet</h3>
          <ul className="mt-3 grid max-w-3xl grid-cols-3 gap-3">
            {picks.map((pick) => (
              <li key={pick.ids.join()}>
                <button type="button" disabled={pending} onClick={() => wear(pick.ids)} className="block w-full text-left disabled:opacity-60">
                  <FlatLay garments={pick.ids.flatMap((id) => garments.find((g) => g.id === id) ?? [])} className="aspect-[4/5] w-full" />
                  <span className="mt-2 block text-sm font-semibold">{pick.title}</span>
                  <span className="block text-sm underline decoration-1 underline-offset-4">Wear this</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {pending && (
        <p className="mt-3">
          <Busy>Hanging it up</Busy>
        </p>
      )}
      {error && (
        <p role="alert" className={`mt-4 max-w-xl ${alertBox}`}>
          {error}
        </p>
      )}
      {picking && (
        <Dialog label={`Your outfit for ${part.name}`} onClose={() => setPicking(false)}>
          <PickOutfit
            garments={garments}
            picked={mine?.pieces.map((p) => p.id) ?? []}
            save="Wear this"
            onSave={async (ids) => {
              const problem = await wearToEvent(part.id, ids);
              if (!problem) setPicking(false);
              return problem;
            }}
          />
        </Dialog>
      )}
    </section>
  );
}

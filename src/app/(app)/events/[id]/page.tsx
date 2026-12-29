import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { MOST_GUESTS } from "@/lib/closet";
import { isUuid } from "@/lib/uuid";
import { AskFriend, LeaveEvent } from "../buttons";
import { Parts } from "./parts";

export const metadata: Metadata = { title: "Event" };

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <div className="mx-auto mt-6 w-full max-w-7xl px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Opening the room" />}>
        <Room params={params} />
      </Suspense>
    </div>
  );
}

async function Room({ params }: Pick<PageProps<"/events/[id]">, "params">) {
  const { id } = await params;
  const { closet } = await requireSession();
  const [room, garments, pieces, friends, opinions] = await Promise.all([
    isUuid(id) ? closet.eventRoom(id) : null,
    closet.garments(),
    closet.styleCloset(),
    closet.friends(),
    closet.opinions(),
  ]);
  if (!room) notFound();
  const canAsk = room.guests.length > MOST_GUESTS ? [] : friends.filter((f) => !room.guests.some((g) => g.id === f.id));
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8">
        <h1 className={`${screenTitle} text-balance`}>{room.name}</h1>
        {room.isMine && (
          <Link href={`/events/${id}/edit`} className={`${quietButton} inline-flex items-center`}>
            Change the plan
          </Link>
        )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-lg">
        {room.guests.map((g) => (
          <li key={g.id} className={g.joined ? "font-semibold" : ""}>
            {g.id === room.me ? "You" : g.name}
            {!g.joined && " (asked)"}
          </li>
        ))}
      </ul>
      <Parts room={room} garments={garments} pieces={pieces} opinions={opinions} />
      <div className="mt-16 flex flex-col items-start gap-4 border-t border-line pt-6">
        {room.isMine && canAsk.length > 0 && <AskFriend id={room.id} friends={canAsk} />}
        <p className="max-w-lg text-sm">
          Everyone who joined sees first names and the clothes picked here. Nobody sees your closet, your photo or your looks
          through this room.
        </p>
        <LeaveEvent id={room.id} isMine={room.isMine} />
      </div>
    </>
  );
}

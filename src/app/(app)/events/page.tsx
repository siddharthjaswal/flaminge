import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import type { EventSummary } from "@/lib/closet";
import { JoinEvent } from "./buttons";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-5xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Events</h1>
      <p className="mt-2 max-w-lg text-lg text-balance">
        A wedding, a birthday, a trip. Plan it with your friends, see who&rsquo;s wearing what, and nobody turns up in the
        same emerald.
      </p>
      <Suspense fallback={<Loading label="Checking the invitations" />}>
        <Events />
      </Suspense>
    </div>
  );
}

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const LIST = new Intl.ListFormat("en-GB");

function when({ parts }: EventSummary) {
  const days = parts.flatMap((p) => p.day ?? []).sort();
  if (!days.length) return LIST.format(parts.map((p) => p.name));
  const [first, last] = [days[0], days[days.length - 1]].map((d) => DAY.format(new Date(`${d}T12:00:00Z`)));
  return first === last ? first : `${first} to ${last}`;
}

async function Events() {
  const { closet } = await requireSession();
  const events = await closet.events();
  return (
    <>
      <Link href="/events/new" className={`${primaryButton} mt-6 max-w-md`}>
        Plan an event
      </Link>
      {events.length > 0 && (
        <ul className="mt-10 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {events.map((event) =>
            event.joined ? (
              <li key={event.id}>
                <Link href={`/events/${event.id}`} className="block h-full bg-panel p-5">
                  <span className="block text-2xl leading-snug font-semibold">{event.name}</span>
                  <span className="mt-1 block">{when(event)}</span>
                  <span className="mt-3 block text-sm">{LIST.format(event.guests)}</span>
                </Link>
              </li>
            ) : (
              <li key={event.id} className="bg-panel p-5">
                <p className="text-2xl leading-snug font-semibold">{event.name}</p>
                <p className="mt-1">{event.host} asked you to plan it together.</p>
                <p className="mt-3 text-sm">
                  Everyone who joins sees the first names and the clothes picked for this event. Not your closet, your photo or
                  your looks.
                </p>
                <JoinEvent id={event.id} />
              </li>
            ),
          )}
        </ul>
      )}
    </>
  );
}

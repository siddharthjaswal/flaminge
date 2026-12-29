import Link from "next/link";
import type { EventSummary, Loan, Together } from "@/lib/closet";
import { addDays, dayOf } from "@/lib/style/diary";
import { isOccasion, occasionName } from "@/lib/occasions";

/** Someone wants this person in a picture, or at an event, and is waiting for an answer. */
type Props = { togethers: Together[]; events: EventSummary[]; loans?: Loan[]; className?: string };

export function TogetherInvites({ togethers, events, loans = [], className = "" }: Props) {
  const waiting = togethers.filter((t) => !t.isMine && t.members.some((m) => m.isMe && !m.ready));
  const asked = events.filter((e) => !e.joined);
  const wanted = loans.filter((l) => l.isMine && l.state === "asked");
  // From the day before, so there's time to wash it.
  const soon = addDays(dayOf(new Date()), 1);
  const due = loans.filter((l) => !l.isMine && l.state === "lent" && l.until && l.until <= soon);
  if (!waiting.length && !asked.length && !wanted.length && !due.length) return null;
  return (
    <ul className={`flex flex-col gap-2 ${className}`}>
      {waiting.map((t) => (
        <li key={t.id}>
          <Link href={`/together/${t.id}`} className="flex items-center justify-between gap-4 bg-panel px-4 py-3">
            <span>
              <strong className="font-semibold">{t.starter}</strong> wants a look together
              {isOccasion(t.occasion) && ` for: ${occasionName(t.occasion).toLowerCase()}`}
            </span>
            <span aria-hidden className="shrink-0 font-semibold underline decoration-1 underline-offset-4">
              Pick your outfit
            </span>
          </Link>
        </li>
      ))}
      {asked.map((e) => (
        <li key={e.id}>
          <Link href="/events" className="flex items-center justify-between gap-4 bg-panel px-4 py-3">
            <span>
              <strong className="font-semibold">{e.host}</strong> invited you: {e.name}
            </span>
            <span aria-hidden className="shrink-0 font-semibold underline decoration-1 underline-offset-4">
              Answer
            </span>
          </Link>
        </li>
      ))}
      {[...wanted, ...due].map((l) => (
        <li key={l.id}>
          <Link href="/borrowing" className="flex items-center justify-between gap-4 bg-panel px-4 py-3">
            <span>
              {l.isMine ? (
                <>
                  <strong className="font-semibold">{l.other}</strong> asks to borrow: {l.name}
                </>
              ) : (
                <>
                  Time to give back <strong className="font-semibold">{l.other}</strong>&rsquo;s {l.name}
                </>
              )}
            </span>
            <span aria-hidden className="shrink-0 font-semibold underline decoration-1 underline-offset-4">
              {l.isMine ? "Answer" : "Open"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

import Link from "next/link";
import type { EventSummary, Together } from "@/lib/closet";
import { isOccasion, occasionName } from "@/lib/occasions";

/** Someone wants this person in a picture, or at an event, and is waiting for an answer. */
type Props = { togethers: Together[]; events: EventSummary[]; className?: string };

export function TogetherInvites({ togethers, events, className = "" }: Props) {
  const waiting = togethers.filter((t) => !t.isMine && t.members.some((m) => m.isMe && !m.ready));
  const asked = events.filter((e) => !e.joined);
  if (!waiting.length && !asked.length) return null;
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
    </ul>
  );
}

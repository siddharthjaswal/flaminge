import Link from "next/link";
import type { Together } from "@/lib/closet";
import { isOccasion, occasionName } from "@/lib/occasions";

/** Someone wants this person in a picture and is waiting for an answer. */
export function TogetherInvites({ togethers, className = "" }: { togethers: Together[]; className?: string }) {
  const waiting = togethers.filter((t) => !t.isMine && t.members.some((m) => m.isMe && !m.ready));
  if (!waiting.length) return null;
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
    </ul>
  );
}

import Link from "next/link";
import type { Friend } from "@/lib/closet";

/** With fewer pieces than this, sliding the rails is quicker than searching. */
const MANY = 8;

/** Ways out of your closet: the ones shared with you, and a search once there's a lot in it. Nothing at all before then. */
export function FriendLinks({ friends, pieces }: { friends: Friend[]; pieces: number }) {
  if (!friends.length && !pieces) return null;
  return (
    <nav aria-label="Closets" className="mx-auto mt-3 flex w-full max-w-7xl items-center gap-4 px-5 lg:mt-4 lg:px-8">
      {friends.length > 0 && (
      <ul className="flex min-w-0 gap-2 overflow-x-auto">
        <li className="shrink-0 rounded-pill bg-pick px-4 py-2 font-semibold text-on-pick" aria-current="page">
          Yours
        </li>
        {friends.map(({ id, name }) => (
          <li key={id} className="shrink-0">
            <Link href={`/people/${id}`} className="block rounded-pill bg-panel px-4 py-2">
              {name}
            </Link>
          </li>
        ))}
      </ul>
      )}
      <Link href="/diary" className="ml-auto flex min-h-11 shrink-0 items-center gap-2 font-semibold">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 6.5h16V20H4ZM4 10.5h16M8.5 3.5v4M15.5 3.5v4" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        Diary
      </Link>
      {pieces >= MANY && (
        <Link href="/clothes" className="flex min-h-11 shrink-0 items-center gap-2 font-semibold">
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 5 5" strokeLinecap="round" />
          </svg>
          Mix and match
        </Link>
      )}
    </nav>
  );
}

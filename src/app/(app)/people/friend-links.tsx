import Link from "next/link";
import type { Friend } from "@/lib/closet";

/** A way from your closet to the ones shared with you. Nothing at all until there is one. */
export function FriendLinks({ friends }: { friends: Friend[] }) {
  if (!friends.length) return null;
  return (
    <nav aria-label="Shared closets" className="mx-auto mt-3 w-full max-w-7xl px-5 lg:mt-4 lg:px-8">
      <ul className="flex gap-2 overflow-x-auto">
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
    </nav>
  );
}

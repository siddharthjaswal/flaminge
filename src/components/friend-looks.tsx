"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { loveLook } from "@/app/actions";
import type { FriendLook } from "@/lib/closet";
import { HeartShape } from "./look-buttons";
import { Scene } from "./scene";

/** Looks that friends chose to show. Loving one tells them. */
export function FriendLooks({ looks, showName = false }: { looks: FriendLook[]; showName?: boolean }) {
  return (
    <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
      {looks.map((look) => (
        <li key={look.id}>
          <div className="relative">
            <Scene
              src={look.imageUrl}
              alt={`${look.friendName} wearing ${look.name}`}
              isCutout={look.isCutout}
              className="aspect-[3/4] w-full"
            />
            <Love look={look} />
          </div>
          {showName && (
            <Link href={`/people/${look.friendId}`} className="mt-3 block text-sm underline-offset-4 hover:underline">
              {look.friendName}
            </Link>
          )}
          <p className={`leading-snug font-semibold ${showName ? "" : "mt-3"}`}>{look.name}</p>
        </li>
      ))}
    </ul>
  );
}

function Love({ look }: { look: FriendLook }) {
  const [loved, show] = useOptimistic(look.loved);
  const [, startTransition] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={loved}
      aria-label={`Love ${look.friendName}'s look: ${look.name}`}
      onClick={() =>
        startTransition(async () => {
          show(!loved);
          await loveLook(look.id, !loved);
        })
      }
      className="absolute top-2 right-2 grid size-11 place-items-center rounded-pill bg-panel text-title"
    >
      <HeartShape filled={loved} />
    </button>
  );
}

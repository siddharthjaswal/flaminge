"use client";

import { useOptimistic, useTransition } from "react";
import { setFriendKind } from "@/app/actions";
import { Segmented } from "@/components/segmented";
import type { FriendKind } from "@/lib/closet";

/** Only changes what they are to you, and so which of your looks they can see. */
export function FriendKindPicker({ id, name, kind }: { id: string; name: string; kind: FriendKind }) {
  const [shown, show] = useOptimistic(kind);
  const [, startTransition] = useTransition();
  return (
    <div className="max-w-md">
      <h2 className="mb-3 text-xl font-semibold">{name} is your</h2>
      <Segmented
        legend={`What ${name} is to you`}
        name="kind"
        value={shown}
        onChange={(next) =>
          startTransition(async () => {
            show(next);
            await setFriendKind(id, next);
          })
        }
        options={[
          ["bestie", "Bestie"],
          ["partner", "Partner"],
          ["friend", "Friend"],
        ]}
      />
      <p className="mt-3 text-sm">
        {shown === "friend"
          ? `${name} sees only the looks you show to all friends.`
          : `${name} sees the looks you show to besties. Nothing else changes.`}
      </p>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { setAudience } from "@/app/actions";
import { quietButton } from "@/components/button";
import { Segmented } from "@/components/segmented";
import type { Audience } from "@/lib/closet";
import { AUDIENCES } from "@/lib/friend-kinds";

type Props = { lookId: string; audience: Audience; hasFriends: boolean; lovedBy: string[] };
const LIST = new Intl.ListFormat("en-GB");

/** Who sees this look inside the app. Starts at nobody, for every look. */
export function AudiencePicker({ lookId, audience, hasFriends, lovedBy }: Props) {
  const [shown, show] = useOptimistic(audience);
  const [, startTransition] = useTransition();
  return (
    <section className="mt-6">
      <h2 className="mb-2 font-semibold">Who can see it</h2>
      {hasFriends ? (
        <>
          <Segmented
            legend="Who can see this look"
            name="audience"
            value={shown}
            onChange={(next) =>
              startTransition(async () => {
                show(next);
                await setAudience(lookId, next);
              })
            }
            options={AUDIENCES}
          />
          <p className="mt-2 text-sm">
            {
              {
                me: "Private. It isn't shown to anyone here.",
                besties: "Your besties and your partner can see it.",
                friends: "Everyone you share closets with can see it.",
              }[shown]
            }
          </p>
          {lovedBy.length > 0 && <p className="mt-2 font-semibold">{LIST.format(lovedBy)} loved this.</p>}
        </>
      ) : (
        <p>
          Only you.{" "}
          <Link href="/people" className={quietButton}>
            Invite a bestie
          </Link>{" "}
          to show it to someone.
        </p>
      )}
    </section>
  );
}

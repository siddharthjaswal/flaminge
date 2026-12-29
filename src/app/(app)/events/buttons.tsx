"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { askToEvent, joinEvent, leaveEvent } from "@/app/actions";
import { quietButton } from "@/components/button";
import { Busy } from "@/components/loaders";

export function JoinEvent({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="mt-4 flex items-center gap-6">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await joinEvent(id);
            router.push(`/events/${id}`);
          })
        }
        className="min-h-12 rounded-pill bg-accent px-6 font-semibold text-on-accent disabled:opacity-60"
      >
        {pending ? <Busy>Joining</Busy> : "Join"}
      </button>
      <button type="button" disabled={pending} onClick={() => startTransition(() => leaveEvent(id))} className={quietButton}>
        No thanks
      </button>
    </div>
  );
}

export function LeaveEvent({ id, isMine }: { id: string; isMine: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        const question = isMine ? "This deletes the event for everyone. Go ahead?" : "Leave, and take your outfits with you?";
        if (window.confirm(question)) startTransition(() => leaveEvent(id));
      }}
      className={`${quietButton} text-alert`}
    >
      {pending ? <Busy>Leaving</Busy> : isMine ? "Delete this event" : "Leave this event"}
    </button>
  );
}

export function AskFriend({ id, friends }: { id: string; friends: { id: string; name: string }[] }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      {friends.map((f) => (
        <button
          key={f.id}
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => askToEvent(id, f.id))}
          className="min-h-11 rounded-pill border border-ink px-4 font-semibold disabled:opacity-60"
        >
          Ask {f.name}
        </button>
      ))}
    </div>
  );
}

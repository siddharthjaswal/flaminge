"use client";

import { useTransition } from "react";
import { unfriend } from "@/app/actions";
import { quietButton } from "@/components/button";
import { Busy } from "@/components/loaders";

export function StopSharing({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (window.confirm(`Stop sharing with ${name}? Neither of you will see the other's closet.`))
          startTransition(() => unfriend(id));
      }}
      className={`${quietButton} text-alert`}
    >
      {pending ? <Busy>Stopping</Busy> : `Stop sharing with ${name}`}
    </button>
  );
}

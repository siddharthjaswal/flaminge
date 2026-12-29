"use client";

import { useActionState } from "react";
import { acceptInvite } from "@/app/actions";
import { alertBox, primaryButton } from "@/components/button";
import { Busy } from "@/components/loaders";

export function Accept({ token }: { token: string }) {
  const [state, accept, pending] = useActionState(() => acceptInvite(token), null);
  return (
    <form action={accept}>
      {state?.error && (
        <p role="alert" className={`mb-4 ${alertBox}`}>
          {state.error}
        </p>
      )}
      <button disabled={pending} className={primaryButton}>
        {pending ? <Busy>Joining closets</Busy> : "Share closets"}
      </button>
    </form>
  );
}

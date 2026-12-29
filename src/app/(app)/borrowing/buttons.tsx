"use client";

import { useState, useTransition, type ReactNode } from "react";
import { endLoan, lend } from "@/app/actions";
import { quietButton } from "@/components/button";
import { Busy } from "@/components/loaders";

export function Lend({ id }: { id: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(async () => setError((await lend(id))?.error ?? null))}
          className="min-h-11 rounded-pill bg-accent px-5 font-semibold text-on-accent disabled:opacity-60"
        >
          {pending ? <Busy>One moment</Busy> : "Lend it"}
        </button>
        <button type="button" disabled={pending} onClick={() => startTransition(() => endLoan(id))} className={quietButton}>
          Not this time
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-alert">
          {error}
        </p>
      )}
    </>
  );
}

export function EndLoan({ id, children }: { id: string; children: ReactNode }) {
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => startTransition(() => endLoan(id))} className={quietButton}>
      {pending ? <Busy>One moment</Busy> : children}
    </button>
  );
}

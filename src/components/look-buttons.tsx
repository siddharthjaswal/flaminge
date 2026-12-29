"use client";

import { useOptimistic, useState, useTransition } from "react";
import { deleteLook, favouriteLook } from "@/app/actions";
import { alertBox, quietButton } from "./button";
import { Busy } from "@/components/loaders";

export function HeartShape({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-6"
      aria-hidden
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    >
      <path d="M12 20.5C5.5 15.6 3 12.3 3 8.8A4.8 4.8 0 0 1 7.8 4c1.8 0 3.3.9 4.2 2.4C12.9 4.9 14.4 4 16.2 4A4.8 4.8 0 0 1 21 8.8c0 3.5-2.5 6.8-9 11.7Z" />
    </svg>
  );
}

export function Heart({ lookId, name, on, className = "" }: { lookId: string; name: string; on: boolean; className?: string }) {
  const [shown, show] = useOptimistic(on);
  const [, startTransition] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={shown}
      aria-label={`Favourite: ${name}`}
      onClick={() =>
        startTransition(async () => {
          show(!shown);
          await favouriteLook(lookId, !shown);
        })
      }
      className={`grid size-11 place-items-center rounded-pill bg-panel text-title ${className}`}
    >
      <HeartShape filled={shown} />
    </button>
  );
}

export function DeleteLook({ lookId, failed = false }: { lookId: string; failed?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const warning = failed
    ? "Delete this look?"
    : "Delete this look, its other views and its link? Trying it on again would use another AI picture.";
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (window.confirm(warning)) startTransition(async () => setError((await deleteLook(lookId))?.error ?? null));
        }}
        className={`${quietButton} self-start text-alert`}
      >
        {pending ? <Busy>Deleting</Busy> : "Delete this look"}
      </button>
      {error && (
        <p role="alert" className={alertBox}>
          {error}
        </p>
      )}
    </>
  );
}

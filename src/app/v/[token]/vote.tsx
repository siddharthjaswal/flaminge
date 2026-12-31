"use client";

import { useOptimistic, useState, useTransition } from "react";
import { vote } from "@/app/actions";
import { alertBox } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Scene } from "@/components/scene";

type Props = {
  token: string;
  looks: { id: string; name: string; isCutout: boolean }[];
  mine: string | null;
  /** Shown only after voting, so nobody just follows the others. */
  counts: Record<string, number> | null;
};

export function Vote({ token, looks, mine, counts }: Props) {
  const [name, setName] = useState("");
  const [picked, show] = useOptimistic(mine);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const total = counts ? Object.values(counts).reduce((sum, n) => sum + n, 0) : 0;
  return (
    <>
      <label className="mt-5 block max-w-sm">
        <span className="mb-2 block font-semibold">Your name (optional)</span>
        <input
          maxLength={30}
          autoComplete="given-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={field}
        />
      </label>
      <ul className={`mt-6 grid grid-cols-2 gap-x-3 gap-y-7 lg:gap-x-6 ${looks.length > 2 ? "lg:grid-cols-4" : "lg:max-w-3xl"}`}>
        {looks.map((look) => {
          const on = picked === look.id;
          const n = counts?.[look.id] ?? 0;
          return (
            <li key={look.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={on}
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    show(look.id);
                    setError((await vote(token, look.id, name))?.error ?? null);
                  })
                }
                className={`block w-full rounded-corner text-left ${on ? "outline-4 outline-offset-2 outline-title" : ""}`}
              >
                <Scene
                  src={`/v/${token}/picture/${look.id}`}
                  alt=""
                  isCutout={look.isCutout}
                  className="aspect-[3/5] w-full"
                />
                <span className="mt-3 block leading-snug font-semibold">{look.name}</span>
                <span className="block text-sm">
                  {counts ? `${n} ${n === 1 ? "vote" : "votes"}${on ? ", with yours" : ""}` : "Tap to vote"}
                </span>
              </button>
              {counts && (
                <span aria-hidden className="mt-2 block h-1.5 bg-panel">
                  <span className="block h-full bg-title" style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className={`mt-6 ${alertBox}`}>
          {error}
        </p>
      )}
      {picked && !error && (
        <p role="status" className="mt-6 font-semibold">
          Noted. Tap another if you change your mind.
        </p>
      )}
    </>
  );
}

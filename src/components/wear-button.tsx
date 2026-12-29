"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { wear } from "@/app/actions";
import { dayOf, type Day } from "@/lib/style/diary";
import { quietButton } from "./button";
import { Busy } from "./loaders";

type Props = { garmentIds: string[]; lookId: string | null; /** For a plan. Today when left out. */ day?: Day; className?: string };

/** One tap in the morning, and the diary knows. */
export function WearButton({ garmentIds, lookId, day, className = "" }: Props) {
  const [said, setSaid] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  if (done) {
    return (
      <Link href="/diary" className={`${quietButton} inline-flex items-center ${className}`}>
        It&rsquo;s in your diary
      </Link>
    );
  }
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const problem = await wear(garmentIds, day ?? dayOf(new Date()), lookId);
          setSaid(problem?.error ?? null);
          setDone(!problem);
        })
      }
      className={`${quietButton} ${className}`}
    >
      {pending ? <Busy>Noting it</Busy> : (said ?? (day ? "Put it in my diary" : "Wearing it today"))}
    </button>
  );
}

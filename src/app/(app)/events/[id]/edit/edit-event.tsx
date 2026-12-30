"use client";

import Link from "next/link";
import { useLayoutEffect, useState, useTransition } from "react";
import { changeEvent } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Busy } from "@/components/loaders";
import { isOccasion } from "@/lib/occasions";
import { PartsEditor, type Part } from "../../parts-editor";

type Saved = { id: string; name: string; day: string | null; occasion: string; /** How many people have picked an outfit for it. */ picked: number };

export function EditEvent({ id, name, parts: saved }: { id: string; name: string; parts: Saved[] }) {
  const [title, setTitle] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const asSaved = (): Part[] =>
    saved.map(({ id, name, day, occasion }, key) => ({ key, id, name, day: day ?? "", occasion: isOccasion(occasion) ? occasion : "party" }));
  const [parts, setParts] = useState(asSaved);
  // This page stays alive for a while after they leave it, and half-made changes would still be here next time.
  useLayoutEffect(
    () => () => {
      setTitle(name);
      setParts(asSaved());
      setError(null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on leaving
    [],
  );
  const [pending, startTransition] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const dropped = saved.filter((s) => s.picked && !parts.some((p) => p.id === s.id)).map((s) => s.name);
        if (dropped.length && !window.confirm(`Outfits are already picked for ${dropped.join(" and ")}. Remove it for everyone?`)) return;
        startTransition(async () => {
          const plan = parts.map(({ id, name, occasion, day }) => ({ id, name, occasion, day: day || null }));
          setError((await changeEvent(id, title, plan))?.error ?? null);
        });
      }}
      className="mt-6 flex flex-col gap-9"
    >
      <label className="block">
        <span className="mb-2 block text-xl font-semibold">What it&rsquo;s called</span>
        <input maxLength={60} autoComplete="off" value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
      </label>
      <PartsEditor parts={parts} onChange={setParts} />
      <div>
        {error && (
          <p role="alert" className={`mb-3 ${alertBox}`}>
            {error}
          </p>
        )}
        <button disabled={pending} className={primaryButton}>
          {pending ? <Busy>Saving</Busy> : "Save"}
        </button>
        <Link href={`/events/${id}`} className={`${quietButton} mt-3 inline-flex items-center`}>
          Leave it as it was
        </Link>
      </div>
    </form>
  );
}

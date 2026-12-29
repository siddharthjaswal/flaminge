"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { startEvent } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Busy } from "@/components/loaders";
import type { Friend } from "@/lib/closet";
import { OCCASIONS, type Occasion } from "@/lib/occasions";
import { EVENT_KINDS } from "@/lib/style/events";

type Part = { key: number; name: string; occasion: Occasion; day: string };
const MOST = 8;
const chip =
  "flex min-h-12 cursor-pointer items-center rounded-pill bg-panel px-5 has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-focus-visible:outline-3 has-focus-visible:outline-offset-2";

export function PlanForm({ friends }: { friends: Friend[] }) {
  const [kind, setKind] = useState(EVENT_KINDS[0].id);
  const [name, setName] = useState("");
  const [parts, setParts] = useState<Part[]>(() => EVENT_KINDS[0].parts.map((p, key) => ({ ...p, key, day: "" })));
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const change = (key: number, update: Partial<Part>) => setParts((all) => all.map((p) => (p.key === key ? { ...p, ...update } : p)));
  const nextKey = Math.max(0, ...parts.map((p) => p.key)) + 1;
  const suggested = EVENT_KINDS.find((k) => k.id === kind)!.name;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const plan = parts.map(({ name, occasion, day }) => ({ name, occasion, day: day || null }));
          setError((await startEvent(name.trim() || suggested, plan, picked))?.error ?? null);
        });
      }}
      className="mt-6 flex flex-col gap-9"
    >
      <fieldset>
        <legend className="mb-3 text-xl font-semibold">What is it?</legend>
        <div className="flex flex-wrap gap-2.5">
          {EVENT_KINDS.map((k) => (
            <label key={k.id} className={chip}>
              <input
                type="radio"
                name="kind"
                className="sr-only"
                checked={kind === k.id}
                onChange={() => {
                  setKind(k.id);
                  setParts(k.parts.map((p, i) => ({ ...p, key: nextKey + i, day: "" })));
                }}
              />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-2 block text-xl font-semibold">What shall we call it?</span>
        <input maxLength={60} autoComplete="off" placeholder={suggested} value={name} onChange={(e) => setName(e.target.value)} className={field} />
      </label>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-xl font-semibold">The parts you&rsquo;ll dress for</legend>
        <ul className="flex flex-col gap-2">
          {parts.map((part) => (
            <li key={part.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 bg-panel p-3 sm:grid-cols-[minmax(0,1fr)_9.5rem_9.5rem_auto]">
              <input
                aria-label="Name of this part"
                maxLength={40}
                autoComplete="off"
                value={part.name}
                onChange={(e) => change(part.key, { name: e.target.value })}
                className="min-h-11 min-w-0 bg-ground px-3"
              />
              <button
                type="button"
                aria-label={`Remove ${part.name || "this part"}`}
                disabled={parts.length === 1}
                onClick={() => setParts((all) => all.filter((p) => p.key !== part.key))}
                className="grid size-11 place-items-center disabled:opacity-35 sm:order-last"
              >
                <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
                </svg>
              </button>
              <div className="col-span-2 grid grid-cols-2 gap-2 sm:contents">
                <select
                  aria-label={`How dressy ${part.name || "this part"} is`}
                  value={part.occasion}
                  onChange={(e) => change(part.key, { occasion: e.target.value as Occasion })}
                  className="picker min-h-11 min-w-0 appearance-none bg-ground bg-no-repeat pr-9 pl-3"
                >
                  {OCCASIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  aria-label={`Day of ${part.name || "this part"}`}
                  value={part.day}
                  onChange={(e) => change(part.key, { day: e.target.value })}
                  className="min-h-11 min-w-0 bg-ground px-3"
                />
              </div>
            </li>
          ))}
        </ul>
        {parts.length < MOST && (
          <button
            type="button"
            onClick={() => setParts((all) => [...all, { key: nextKey, name: "", occasion: "party", day: all[all.length - 1]?.day ?? "" }])}
            className={`${quietButton} mt-2`}
          >
            Add another part
          </button>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-xl font-semibold">Who&rsquo;s going with you?</legend>
        {friends.length ? (
          <div className="flex flex-wrap gap-2.5">
            {friends.map((f) => (
              <label key={f.id} className={chip}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={picked.includes(f.id)}
                  onChange={() => setPicked((p) => (p.includes(f.id) ? p.filter((id) => id !== f.id) : [...p, f.id]))}
                />
                {f.name}
              </label>
            ))}
          </div>
        ) : (
          <p>
            Just you for now. You can{" "}
            <Link href="/people" className={quietButton}>
              invite a bestie
            </Link>{" "}
            and add them later.
          </p>
        )}
      </fieldset>

      <div>
        {error && (
          <p role="alert" className={`mb-3 ${alertBox}`}>
            {error}
          </p>
        )}
        <button disabled={pending} className={primaryButton}>
          {pending ? <Busy>Opening the room</Busy> : picked.length ? "Start and ask them" : "Start planning"}
        </button>
      </div>
    </form>
  );
}

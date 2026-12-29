"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { startEvent } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Busy } from "@/components/loaders";
import type { Friend } from "@/lib/closet";
import { EVENT_KINDS } from "@/lib/style/events";
import { PartsEditor, type Part } from "../parts-editor";

const chip =
  "flex min-h-12 cursor-pointer items-center rounded-pill bg-panel px-5 has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-focus-visible:outline-3 has-focus-visible:outline-offset-2";

export function PlanForm({ friends }: { friends: Friend[] }) {
  const [kind, setKind] = useState(EVENT_KINDS[0].id);
  const [name, setName] = useState("");
  const [parts, setParts] = useState<Part[]>(() => EVENT_KINDS[0].parts.map((p, key) => ({ ...p, key, day: "" })));
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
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

      <PartsEditor parts={parts} onChange={setParts} />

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

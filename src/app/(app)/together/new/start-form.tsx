"use client";

import { useActionState, useState } from "react";
import { startTogether } from "@/app/actions";
import { alertBox, primaryButton } from "@/components/button";
import { Busy } from "@/components/loaders";
import type { Friend } from "@/lib/closet";
import { KIND_NAME } from "@/lib/friend-kinds";
import { OCCASIONS } from "@/lib/occasions";

const MOST_OTHERS = 2;
const chip =
  "flex min-h-12 cursor-pointer items-center rounded-pill bg-panel px-5 has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-disabled:opacity-50 has-focus-visible:outline-3 has-focus-visible:outline-offset-2";

export function StartForm({ friends, chosen }: { friends: Friend[]; chosen: string }) {
  const [state, start, pending] = useActionState(startTogether, null);
  const [picked, setPicked] = useState(() => friends.filter((f) => f.id === chosen).map((f) => f.id));
  const full = picked.length >= MOST_OTHERS;
  return (
    <form action={start} className="mt-6 flex flex-col gap-8">
      <fieldset>
        <legend className="mb-3 text-xl font-semibold">Who&rsquo;s in it?</legend>
        <div className="flex flex-wrap gap-2.5">
          {friends.map(({ id, name, kind }) => {
            const on = picked.includes(id);
            return (
              <label key={id} className={chip}>
                <input
                  type="checkbox"
                  name="friend"
                  value={id}
                  className="sr-only"
                  checked={on}
                  disabled={!on && full}
                  onChange={() => setPicked(on ? picked.filter((p) => p !== id) : [...picked, id])}
                />
                {name}
                <span className="sr-only">, {KIND_NAME[kind]}</span>
              </label>
            );
          })}
        </div>
        <p className="mt-3 text-sm">You and up to two others.</p>
      </fieldset>
      <fieldset>
        <legend className="mb-3 text-xl font-semibold">What&rsquo;s the occasion?</legend>
        <div className="flex flex-wrap gap-2.5">
          {OCCASIONS.map(([id, label]) => (
            <label key={id} className={chip}>
              <input type="radio" name="occasion" value={id} className="sr-only" required />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        {state?.error && (
          <p role="alert" className={`mb-3 ${alertBox}`}>
            {state.error}
          </p>
        )}
        <button disabled={pending} className={primaryButton}>
          {pending ? <Busy>Asking them</Busy> : "Ask them"}
        </button>
        <p className="mt-3 text-sm">
          Each of you picks your own outfit and says yes before anything is made. It uses one of your AI pictures, not
          theirs.
        </p>
      </div>
    </form>
  );
}

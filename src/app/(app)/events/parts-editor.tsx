"use client";

import { quietButton } from "@/components/button";
import { OCCASIONS, type Occasion } from "@/lib/occasions";

/** `id` is there once it has been saved. */
export type Part = { key: number; id?: string; name: string; occasion: Occasion; day: string };
const MOST = 8;

/** The parts of an event: what each is called, how dressy it is and when. */
export function PartsEditor({ parts, onChange }: { parts: Part[]; onChange: (parts: Part[]) => void }) {
  const change = (key: number, update: Partial<Part>) => onChange(parts.map((p) => (p.key === key ? { ...p, ...update } : p)));
  const nextKey = Math.max(0, ...parts.map((p) => p.key)) + 1;
  return (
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
              className="rounded-small min-h-11 min-w-0 bg-ground px-3"
            />
            <button
              type="button"
              aria-label={`Remove ${part.name || "this part"}`}
              disabled={parts.length === 1}
              onClick={() => onChange(parts.filter((p) => p.key !== part.key))}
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
                className="picker rounded-small min-h-11 min-w-0 appearance-none bg-ground bg-no-repeat pr-9 pl-3"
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
                className="rounded-small min-h-11 min-w-0 bg-ground px-3"
              />
            </div>
          </li>
        ))}
      </ul>
      {parts.length < MOST && (
        <button
          type="button"
          onClick={() => onChange([...parts, { key: nextKey, name: "", occasion: "party", day: parts[parts.length - 1]?.day ?? "" }])}
          className={`${quietButton} mt-2`}
        >
          Add another part
        </button>
      )}
    </fieldset>
  );
}

"use client";

import { useState } from "react";

type Props = { title: string; unit: [one: string, many: string]; days: { day: string; n: number }[] };

const NAME = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** One bar a day. The line above says what the bar under the pointer stands for, or the total. */
export function DayBars({ title, unit, days }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const most = Math.max(1, ...days.map((d) => d.n));
  const name = (day: string) => NAME.format(new Date(day));
  const say = (n: number) => `${n} ${n === 1 ? unit[0] : unit[1]}`;
  const shown = picked === null ? null : days[picked];
  return (
    <figure className="mt-3 bg-panel p-4 first:mt-0">
      <figcaption className="flex justify-between gap-3">
        <span>{title}</span>
        <span className="text-sm">{shown ? `${name(shown.day)}: ${say(shown.n)}` : `Most in a day: ${most > 1 || days.some((d) => d.n) ? most : 0}`}</span>
      </figcaption>
      <ol className="mt-3 flex h-24 items-stretch border-b border-ink" onPointerLeave={() => setPicked(null)}>
        {days.map(({ day, n }, i) => (
          <li
            key={day}
            className="flex flex-1 items-end px-px"
            onPointerEnter={() => setPicked(i)}
            onPointerDown={() => setPicked(i)}
          >
            <span className="sr-only">{`${name(day)}: ${say(n)}`}</span>
            <span
              aria-hidden
              className={`mx-auto w-full max-w-6 rounded-t-sm bg-title ${picked !== null && picked !== i ? "opacity-40" : ""}`}
              style={{ height: n ? `${Math.max(4, (n / most) * 100)}%` : 0 }}
            />
          </li>
        ))}
      </ol>
      <p aria-hidden className="mt-1 flex justify-between text-sm">
        <span>{name(days[0].day)}</span>
        <span>{name(days[days.length - 1].day)}</span>
      </p>
    </figure>
  );
}

"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Hanger } from "./hanger";
import { Logo } from "./logo";

type Props = {
  /** When it began, so coming back to the page doesn't start the bar again. */
  since: Date;
  /** How long it usually takes, in seconds. */
  usual: number;
  steps: string[];
  /** Shown once it's running late. */
  late: string;
  /** Something to look at in the meantime, instead of the flamingo. */
  children?: ReactNode;
};

/** The flamingo keeps you company while a hanger travels along the rail. It slows down but never claims to be done. */
export function LongWait({ since, usual, steps, late, children }: Props) {
  // Nothing until it's running in the browser: the server's clock and theirs can differ, and its page is a snapshot.
  const [seconds, setSeconds] = useState(0);
  const start = since.getTime();
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, (Date.now() - start) / 1000));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [start]);

  const done = 0.96 * (1 - Math.exp((-1.7 * seconds) / usual));
  const isLate = seconds > usual * 2;
  const step = steps[Math.min(steps.length - 1, Math.floor((seconds / usual) * steps.length))];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-12 text-center">
      {children || <Logo nodding className="w-32" />}
      <div aria-hidden className="relative mt-2 h-12 w-64">
        <div className="absolute inset-x-0 top-[0.3rem] h-0.75 rounded-pill bg-line" />
        <div
          className="absolute left-0 top-[0.3rem] h-0.75 rounded-pill bg-rail transition-[width] duration-500 ease-linear"
          style={{ width: `${done * 100}%` }}
        />
        <div
          className="absolute top-0 w-14 -translate-x-1/2 transition-[left] duration-500 ease-linear"
          style={{ left: `${done * 100}%` }}
        >
          <Hanger onRail className="sway w-full" />
        </div>
      </div>
      <div>
        <p role="status" className="text-xl font-semibold">
          {step}
        </p>
        <p className="mt-2 text-balance">{isLate ? late : `Usually about ${usual} seconds.`}</p>
      </div>
    </div>
  );
}

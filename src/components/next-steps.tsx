import Link from "next/link";
import { quietButton } from "./button";

const WORDS = ["No", "One", "Two", "Three", "Four"];
/** How many pieces make each of these worth using, and what to say about it. */
const STEPS = [
  { at: 5, then: "mornings are done", why: "\"Dress me\" picks you an outfit for the weather." },
  { at: 8, then: "your week is planned", why: "Seven days of outfits, in one tap." },
];

/** What a few more pieces would open up. Gone once there's enough for all of it. */
export function NextSteps({ pieces, className = "" }: { pieces: number; className?: string }) {
  const step = STEPS.find(({ at }) => pieces < at);
  if (!pieces || !step) return null;
  const more = step.at - pieces;
  return (
    <section aria-label="What's next" className={className}>
      <div className="flex items-center gap-4 bg-panel px-4 py-2 lg:py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-snug font-semibold lg:text-xl">
            {WORDS[more]} more {more === 1 ? "piece" : "pieces"}, and {step.then}
          </h2>
          <p className="hidden lg:block">{step.why}</p>
          <div role="img" aria-label={`${pieces} of ${step.at} pieces`} className="mt-1.5 h-1 max-w-sm lg:mt-2.5 bg-line">
            <div className="h-full bg-accent" style={{ width: `${(pieces / step.at) * 100}%` }} />
          </div>
        </div>
        <Link href="/add" className={`${quietButton} inline-flex shrink-0 items-center`}>
          Add<span className="sr-only"> clothes</span>
        </Link>
      </div>
    </section>
  );
}

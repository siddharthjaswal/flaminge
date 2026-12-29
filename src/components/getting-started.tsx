import Link from "next/link";
import type { Category } from "@/lib/categories";

type Props = { owned: Category[]; hasPhoto: boolean; className?: string };

/** The three things between a new person and seeing themselves dressed. Gone once they're done. */
export function GettingStarted({ owned, hasPhoto, className = "" }: Props) {
  const dress = owned.includes("one_piece");
  const steps = [
    { done: dress || owned.includes("top"), todo: "Add a top", did: dress ? "A dress" : "A top", href: "/add?kind=top" },
    { done: dress || owned.includes("bottom"), todo: "Add a bottom", did: dress ? "No bottom needed" : "A bottom", href: "/add?kind=bottom" },
    { done: hasPhoto, todo: "Add a photo of you", did: "A photo of you", href: "/you" },
  ];
  if (steps.every((s) => s.done)) return null;
  return (
    <ul className={`flex flex-col gap-1 ${className}`} aria-label="Getting started">
      {steps.map(({ done, todo, did, href }) => (
        <li key={href}>
          {done ? (
            <span className="flex min-h-13 items-center gap-3 px-4">
              <Tick done />
              {did}
              <span className="sr-only">(done)</span>
            </span>
          ) : (
            <Link href={href} className="flex min-h-13 items-center gap-3 bg-panel px-4 font-semibold">
              <Tick />
              {todo}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

const Tick = ({ done }: { done?: boolean }) => (
  <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" className={done ? "fill-pick stroke-pick" : "stroke-ink"} />
    {done && <path d="m7.5 12.5 3 3 6-6.5" className="stroke-on-pick" />}
  </svg>
);

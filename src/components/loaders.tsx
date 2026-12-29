import type { ReactNode } from "react";
import { Hanger } from "./hanger";

/**
 * How the app says "wait", from short to long:
 * - `Busy`: inside a button that was just pressed.
 * - `HangerRail`: a part of the page being filled, such as outfit ideas.
 * - `Working`: over a picture that's being made from the one underneath.
 * - `Loading` in logo.tsx: a whole page on its way.
 * - `LongWait`: a try-on, which takes long enough to deserve a progress bar.
 */

export const Busy = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex items-center justify-center gap-2.5">
    <Hanger plain className="w-6 shrink-0 sway" />
    {children}
  </span>
);

/** Three hangers swinging one after the other, like dots in a row but ours. */
export function HangerRail({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <div role="status" className={`appear flex flex-col items-center gap-4 text-center ${className}`}>
      <div aria-hidden className="relative flex w-60 max-w-full justify-center gap-[4%] pt-2">
        <div className="absolute inset-x-0 top-[0.8rem] h-0.75 rounded-pill bg-rail" />
        {[0, 1, 2].map((i) => (
          <Hanger key={i} onRail className="wave relative w-[26%] max-w-14" />
        ))}
      </div>
      {children && <p>{children}</p>}
    </div>
  );
}

/** Goes inside something `relative`. Steam drifts over the picture while a label says what's going on. */
export function Working({ children }: { children: ReactNode }) {
  return (
    <>
      <span aria-hidden className="steam absolute inset-0" />
      <span
        role="status"
        className="absolute inset-x-2 bottom-4 mx-auto flex w-fit items-center gap-2 rounded-pill bg-pick px-4 py-1.5 text-sm font-semibold text-on-pick"
      >
        <Hanger plain className="w-5 shrink-0 sway" />
        {children}
      </span>
    </>
  );
}

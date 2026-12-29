import type { ReactNode } from "react";
import { Hanger } from "./hanger";

/** A page with nothing on it yet: bare hangers, and what to do about it. */
export function EmptyRail({ children }: { children: ReactNode }) {
  return (
    <div className="mt-8">
      <div aria-hidden className="relative -mx-5 flex justify-center gap-8 pt-2 lg:mx-0 lg:justify-start">
        <div className="absolute inset-x-0 top-3 h-1 bg-rail" />
        {[0, 1, 2].map((i) => (
          <Hanger key={i} onRail className="wave relative w-24 shrink-0" />
        ))}
      </div>
      <div className="mt-8 max-w-md">{children}</div>
    </div>
  );
}

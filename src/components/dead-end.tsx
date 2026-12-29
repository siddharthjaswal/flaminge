import type { ReactNode } from "react";
import { screenTitle } from "./button";
import { Hanger } from "./hanger";

/** An empty hanger, for when there's nothing to show: a page that isn't there, or one that broke. */
export function DeadEnd({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <div aria-hidden className="relative mt-10 flex justify-center pt-2">
        <div className="absolute inset-x-0 top-3 h-1 bg-rail" />
        <Hanger onRail className="sway relative w-28" />
      </div>
      <div className="mx-auto mt-10 w-full max-w-md px-5 text-center">
        <h1 className={`${screenTitle} text-balance`}>{title}</h1>
        {children}
      </div>
    </div>
  );
}

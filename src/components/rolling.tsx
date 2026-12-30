"use client";

import NumberFlow from "@number-flow/react";

/** A count whose digits roll to the next number. */
export function Rolling({ children }: { children: number }) {
  return <NumberFlow value={children} transformTiming={{ duration: 520, easing: "cubic-bezier(.22,1,.36,1)" }} />;
}

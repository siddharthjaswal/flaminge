"use client";

import { useSyncExternalStore } from "react";
import { dayOf, type Day } from "@/lib/style/diary";

/** Checked now and then, so a page left open overnight wakes up on the right day. */
function onNewDay(tell: () => void) {
  const timer = setInterval(tell, 60_000);
  return () => clearInterval(timer);
}

/** Today where they are. Null on the server, which can't know. */
export const useToday = (): Day | null => useSyncExternalStore(onNewDay, () => dayOf(new Date()), () => null);

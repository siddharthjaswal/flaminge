"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isFromOldRelease, reloadOnce } from "@/lib/release";

const mine = process.env.NEXT_PUBLIC_RELEASE;
const BETWEEN_MS = 60_000;

/**
 * Keeps a page that stays open from falling behind the server. Coming back to it after a release refreshes it, but
 * only if nothing on it has been touched: a half-filled form or a few picked pieces are worth more than being up to
 * date. Those pages catch up the next time the person goes somewhere, and their buttons work until then.
 */
export function ReleaseWatch() {
  const path = usePathname();
  const touched = useRef(false);
  useEffect(() => {
    touched.current = false;
  }, [path]);

  useEffect(() => {
    if (!mine) return; // Not a release, so there's nothing to compare.
    const touch = (event: Event) => {
      const on = event.target as Element | null;
      if (event.type !== "click" || on?.closest("main button, main summary, dialog")) touched.current = true;
    };
    let asked = 0;
    const comeBack = async () => {
      if (document.visibilityState !== "visible" || touched.current || Date.now() - asked < BETWEEN_MS) return;
      asked = Date.now();
      const live = await fetch("/api/version", { cache: "no-store" }).then((r) => r.json()).then((v) => v.release).catch(() => null);
      // They may have started on something while it was asking.
      if (live && live !== mine && !touched.current) reloadOnce();
    };
    // A page the browser had put away, brought back as it was. One that has only just loaded is new anyway.
    const restored = (event: PageTransitionEvent) => void (event.persisted && comeBack());
    const failed = (event: PromiseRejectionEvent) => {
      if (isFromOldRelease(event.reason) && reloadOnce()) event.preventDefault();
    };
    for (const type of ["input", "change", "click"]) document.addEventListener(type, touch, true);
    document.addEventListener("visibilitychange", comeBack);
    addEventListener("pageshow", restored);
    addEventListener("unhandledrejection", failed);
    return () => {
      for (const type of ["input", "change", "click"]) document.removeEventListener(type, touch, true);
      document.removeEventListener("visibilitychange", comeBack);
      removeEventListener("pageshow", restored);
      removeEventListener("unhandledrejection", failed);
    };
  }, []);
  return null;
}

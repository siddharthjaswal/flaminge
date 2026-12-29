"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Refreshes the page while something is being made. */
export function KeepChecking() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

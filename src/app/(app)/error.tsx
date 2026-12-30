"use client";

import { useEffect, useState } from "react";
import { primaryButton } from "@/components/button";
import { DeadEnd } from "@/components/dead-end";
import { Loading } from "@/components/logo";
import { isFromOldRelease, reloadOnce } from "@/lib/release";

/** The server has already noted what went wrong, for the Stats page. */
export default function ScreenError({ error, retry }: { error: unknown; retry: () => void }) {
  // A page from before the last release only needs the new one.
  const old = isFromOldRelease(error);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!old || reloadOnce()) return;
    const timer = setTimeout(() => setStuck(true));
    return () => clearTimeout(timer);
  }, [old]);
  if (old && !stuck) return <Loading label="Getting the latest version" />;
  return (
    <DeadEnd title="This didn&rsquo;t open">
      <p className="mt-3 mb-8 text-lg text-balance">Your clothes and looks are safe. It&rsquo;s usually gone in a moment.</p>
      <button type="button" onClick={() => (old ? location.reload() : retry())} className={primaryButton}>
        Try again
      </button>
    </DeadEnd>
  );
}

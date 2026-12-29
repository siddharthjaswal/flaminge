"use client";

import { primaryButton } from "@/components/button";
import { DeadEnd } from "@/components/dead-end";

/** The server has already noted what went wrong, for the Stats page. */
export default function ScreenError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <DeadEnd title="This didn&rsquo;t open">
      <p className="mt-3 mb-8 text-lg text-balance">Your clothes and looks are safe. It&rsquo;s usually gone in a moment.</p>
      <button type="button" onClick={() => retry()} className={primaryButton}>
        Try again
      </button>
    </DeadEnd>
  );
}

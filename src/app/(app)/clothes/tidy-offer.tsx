"use client";

import { useState, useTransition, type ReactNode } from "react";
import { tidySome } from "@/app/actions";
import { quietButton } from "@/components/button";
import { Busy } from "@/components/loaders";

/** Keeps the offer up while it works through the closet, so its list of changes can be read afterwards. */
export function Tidying({ untidy, children }: { untidy: number; children: ReactNode }) {
  const [offered] = useState(untidy > 0);
  return (
    <>
      {(offered || untidy > 0) && <TidyOffer count={untidy} />}
      {children}
    </>
  );
}

/** For pieces added before they had types. Goes a few at a time, so there's something to watch. */
function TidyOffer({ count }: { count: number }) {
  const [left, setLeft] = useState(count);
  const [renamed, setRenamed] = useState<{ from: string; to: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function tidy() {
    startTransition(async () => {
      setError(null);
      for (let before = Infinity; ; ) {
        const result = await tidySome().catch(() => ({ error: "The connection dropped. Try again." }));
        if ("error" in result) return setError(result.error);
        // A new capital letter isn't news.
        const real = result.renamed.filter(({ from, to }) => from.toLowerCase() !== to.toLowerCase());
        setRenamed((all) => [...all, ...real]);
        setLeft(result.left);
        if (!result.left || result.left >= before) return;
        before = result.left;
      }
    });
  }

  return (
    <section aria-label="Tidy up" className="mt-5 bg-panel px-4 py-3 lg:max-w-2xl">
      <p role="status">
        {pending
          ? `Tidying, ${left} to go`
          : left
            ? `${left === 1 ? "One piece has" : `${left} pieces have`} no type yet. We can look at the photos, add types, and neaten names, brands and sizes.`
            : "All tidy."}
      </p>
      {renamed.length > 0 && (
        <ul className="mt-2 text-sm">
          {renamed.map(({ from, to }, i) => (
            <li key={i}>
              {from} is now <strong className="font-semibold">{to}</strong>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-2 font-semibold text-alert">
          {error}
        </p>
      )}
      {left > 0 && (
        <button type="button" disabled={pending} onClick={tidy} className={quietButton}>
          {pending ? <Busy>Tidying</Busy> : "Tidy up"}
        </button>
      )}
    </section>
  );
}

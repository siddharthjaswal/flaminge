"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createLook } from "@/app/actions";
import { primaryButton } from "@/components/button";

/** Refreshes the page until the look is finished. */
export function KeepChecking() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

export function TryAgain({ garmentIds }: { garmentIds: string[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      {error && (
        <p role="alert" className="mb-4 bg-white px-4 py-3 text-tomato">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        className={primaryButton}
        onClick={() =>
          startTransition(async () => {
            const result = await createLook(garmentIds);
            setError(result?.error ?? null);
            router.refresh();
          })
        }
      >
        {pending ? "Getting dressed" : "Try again"}
      </button>
    </>
  );
}

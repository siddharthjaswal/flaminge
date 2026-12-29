"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createLook } from "@/app/actions";
import { alertBox, primaryButton } from "@/components/button";
import { Busy } from "@/components/loaders";

export function TryAgain({ garmentIds }: { garmentIds: string[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      {error && (
        <p role="alert" className={`mb-4 ${alertBox}`}>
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
        {pending ? <Busy>Getting dressed</Busy> : "Try again"}
      </button>
    </>
  );
}

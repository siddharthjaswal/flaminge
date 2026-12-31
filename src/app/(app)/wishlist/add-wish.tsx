"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { addWish } from "@/app/actions";
import { alertBox, quietButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Busy, HangerRail } from "@/components/loaders";

/** One link, one tap. Pasting is enough. */
export function AddWish() {
  const form = useRef<HTMLFormElement>(null);
  const [state, submit, pending] = useActionState(addWish, null);
  return (
    <form ref={form} action={submit} noValidate>
      <label htmlFor="wish" className="mb-2 block font-semibold">
        Shop link
      </label>
      <div className="flex gap-2">
        <input
          id="wish"
          name="url"
          type="url"
          inputMode="url"
          placeholder="https://"
          autoComplete="off"
          className={field}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text").trim();
            if (!/^https?:\/\/\S+$/.test(text)) return;
            e.preventDefault();
            e.currentTarget.value = text;
            form.current?.requestSubmit();
          }}
        />
        <button
          disabled={pending}
          className="min-h-13 shrink-0 rounded-pill bg-pick px-5 font-semibold text-on-pick disabled:opacity-60"
        >
          {pending ? <Busy>Looking</Busy> : "Add"}
        </button>
      </div>
      {pending && <HangerRail className="mt-6">Fetching its photo, brand and price</HangerRail>}
      {state?.error && !pending && (
        <p role="alert" className={`mt-3 ${alertBox}`}>
          {state.error}
        </p>
      )}
      <Link href="/add?want=1" className={`${quietButton} mt-1 inline-flex items-center`}>
        Add from a screenshot
      </Link>
    </form>
  );
}

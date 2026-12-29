"use client";

import { useActionState } from "react";
import { signInWithGoogle } from "@/app/actions";
import { alertBox } from "@/components/button";
import { GoogleButton } from "@/components/google-button";

export function SignIn({ next }: { next: string }) {
  const [state, submit] = useActionState(signInWithGoogle, null);
  return (
    <form action={submit}>
      <input type="hidden" name="next" value={next} />
      <p role="alert" className={state?.error ? `mb-3 ${alertBox}` : ""}>
        {state?.error}
      </p>
      <GoogleButton />
      {/* Remove this line when real Google sign-in replaces the mock. */}
      <p className="mt-2 text-center text-sm">Preview: this signs you in as a guest, without contacting Google.</p>
    </form>
  );
}

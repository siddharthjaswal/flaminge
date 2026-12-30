"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInWithGoogle } from "@/app/actions";
import { alertBox } from "@/components/button";
import { GoogleButton } from "@/components/google-button";

type Props = { next: string; problem: string | null; mock: boolean; /** Anyone with a Google account may join. */ open: boolean };

export function SignIn({ next, problem, mock, open }: Props) {
  const [state, submit] = useActionState(signInWithGoogle, null);
  const error = state?.error ?? problem;
  return (
    <form action={submit}>
      <input type="hidden" name="next" value={next} />
      <p role="alert" className={error ? `mb-3 ${alertBox}` : ""}>
        {error}
      </p>
      <GoogleButton />
      <p className="mt-2 text-center text-sm">
        {mock
          ? "Preview: this signs you in as a guest, without contacting Google."
          : `${open ? "Free while we're testing." : "Invite only for now."} We only use your name and email to keep your closet yours.`}{" "}
        <Link href="/privacy" className="underline decoration-1 underline-offset-4">
          Privacy
        </Link>
      </p>
    </form>
  );
}

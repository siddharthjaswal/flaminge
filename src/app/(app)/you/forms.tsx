"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteEverything, deleteGarment, saveBodyPhoto, signOut, type FormState } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { PhotoField } from "@/components/photo-field";

/** Next.js keeps this page alive in the background, so start a clean form after each visit. */
export function BodyPhotoForm() {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <PhotoForm key={visit} />;
}

function PhotoForm() {
  const [photo, setPhoto] = useState<File | null>(null);
  const [state, submit, pending] = useActionState(async (previous: FormState, formData: FormData) => {
    if (!photo) return { error: "Choose a photo first." };
    formData.set("photo", photo);
    return saveBodyPhoto(previous, formData);
  }, null);

  return (
    <form action={submit} className="mt-4 flex flex-col gap-5">
      <p>Stand facing the camera, head to toe, in fitted clothes and good light.</p>
      <PhotoField label="Take or choose a photo" onPhoto={setPhoto} />
      <label className="flex cursor-pointer gap-3">
        <input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0 accent-accent" />
        <span>
          This is me and I&rsquo;m 18 or over. I agree to my photo being stored privately and sent to an AI service to
          create my looks.
        </span>
      </label>
      {state?.error && (
        <p role="alert" className={alertBox}>
          {state.error}
        </p>
      )}
      <button disabled={pending} className={primaryButton}>
        {pending ? "Saving" : "Save photo"}
      </button>
    </form>
  );
}

export function RemoveGarment({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Remove ${name}`}
      onClick={() => {
        if (window.confirm(`Remove "${name}" from your closet?`)) startTransition(() => deleteGarment(id));
      }}
      className={quietButton}
    >
      {pending ? "Removing" : "Remove"}
    </button>
  );
}

export function SignOut() {
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => startTransition(() => signOut())} className={quietButton}>
      {pending ? "Signing out" : "Sign out"}
    </button>
  );
}

export function DeleteEverything() {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (window.confirm("Delete your photo, clothes and looks? This can't be undone."))
          startTransition(() => deleteEverything());
      }}
      className={`${quietButton} text-alert`}
    >
      {pending ? "Deleting" : "Delete everything"}
    </button>
  );
}

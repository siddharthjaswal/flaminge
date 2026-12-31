"use client";

import Link from "next/link";
import { useActionState, useEffect, useOptimistic, useState, useTransition } from "react";
import { allowOpenai, deleteEverything, saveBodyPhoto, signOut, type FormState } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { Photo } from "@/components/photo";
import { PhotoButtons } from "@/components/photo-buttons";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { Busy } from "@/components/loaders";

/** Next.js keeps this page alive in the background, so start a clean form after each visit. */
export function BodyPhotoForm({ withOpenai }: { withOpenai: boolean }) {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <PhotoForm key={visit} withOpenai={withOpenai} />;
}

function PhotoForm({ withOpenai }: { withOpenai: boolean }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function choose(file: File) {
    const small = await shrinkPhoto(file).catch(() => null);
    setPhoto(small);
    setPreview(small && URL.createObjectURL(small));
    setUnreadable(!small);
  }

  const [state, submit, pending] = useActionState(async (previous: FormState, formData: FormData) => {
    if (!photo) return { error: "Choose a photo first." };
    formData.set("photo", photo);
    return saveBodyPhoto(previous, formData);
  }, null);

  return (
    <form action={submit} className="mt-4 flex flex-col gap-5">
      <p>Stand facing the camera, head to toe, in fitted clothes and good light.</p>
      <div className={`flex flex-col gap-4 bg-panel p-4 ${preview ? "" : "py-12"}`}>
        {preview && <Photo src={preview} alt="The photo you chose" className="max-h-[50dvh] w-full object-contain" />}
        <PhotoButtons onFiles={([file]) => choose(file)} countdown={10} />
      </div>
      <p>We cut you out of the background and even out the light, so any backdrop suits you.</p>
      {withOpenai && <input type="hidden" name="openai" value="on" />}
      <label className="flex cursor-pointer gap-3">
        <input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0 accent-accent" />
        <span>
          This is me and I&rsquo;m 18 or over. I agree to my photo being stored privately and sent to Google&rsquo;s AI
          to check it, cut me out and create my looks{withOpenai && ", and to OpenAI, through a company called fal, to create my looks"}.{" "}
          <Link href="/privacy" className="underline decoration-1 underline-offset-4">
            How we look after it
          </Link>
        </span>
      </label>
      {(unreadable || state?.error) && (
        <p role="alert" className={alertBox}>
          {unreadable ? "That photo couldn't be opened. Try a JPEG or PNG." : state?.error}
        </p>
      )}
      <button disabled={pending} className={primaryButton}>
        {pending ? <Busy>Checking your photo</Busy> : "Save photo"}
      </button>
    </form>
  );
}

/** Shown as a tick that saves itself, so there's no button to forget. */
export function OpenaiChoice({ allowed }: { allowed: boolean }) {
  const [pending, startTransition] = useTransition();
  const [on, setOn] = useOptimistic(allowed);
  return (
    <label className="flex cursor-pointer gap-3">
      <input
        type="checkbox"
        checked={on}
        disabled={pending}
        onChange={({ target: { checked } }) =>
          startTransition(async () => {
            setOn(checked);
            await allowOpenai(checked);
          })
        }
        className="mt-1 size-5 shrink-0 accent-accent"
      />
      <span>
        OpenAI, through a company called fal, can have my photo, my looks and the clothes in them, to create my looks, poses and stickers.{" "}
        <Link href="/privacy" className="underline decoration-1 underline-offset-4">
          What they do with them
        </Link>
      </span>
    </label>
  );
}

export function SignOut() {
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => startTransition(() => signOut())} className={quietButton}>
      {pending ? <Busy>Signing out</Busy> : "Sign out"}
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
      {pending ? <Busy>Deleting</Busy> : "Delete everything"}
    </button>
  );
}

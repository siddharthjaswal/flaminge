"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { startWithPhoto, type FormState } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { Busy } from "@/components/loaders";
import { Photo } from "@/components/photo";
import { PhotoButtons } from "@/components/photo-buttons";
import { shrinkPhoto } from "@/lib/shrink-photo";

/** The one thing a new person is asked for. The promise appears with the photo, when it means something. */
export function FirstPhoto({ withOpenai }: { withOpenai: boolean }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  // The promise and the button come with the photo, and on a phone they'd be out of sight.
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (preview) form.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [preview]);

  async function choose(file: File) {
    const small = await shrinkPhoto(file).catch(() => null);
    setPhoto(small);
    setPreview(small && URL.createObjectURL(small));
    setUnreadable(!small);
  }

  const [state, submit, pending] = useActionState(async (previous: FormState, formData: FormData) => {
    if (!photo) return { error: "Choose a photo first." };
    formData.set("photo", photo);
    return startWithPhoto(previous, formData);
  }, null);

  const problem = unreadable ? "That photo couldn't be opened. Try a JPEG or PNG." : pending ? null : state?.error;
  return (
    <form ref={form} action={submit} className="flex scroll-mt-4 flex-col gap-5">
      {preview ? (
        <div className="relative overflow-hidden bg-panel p-4">
          <Photo eager src={preview} alt="The photo you chose" className="max-h-[38dvh] w-full object-contain" />
          {pending && <span aria-hidden className="steam absolute inset-0" />}
        </div>
      ) : (
        <div className="bg-panel px-4 py-10">
          <PhotoButtons onFiles={([file]) => choose(file)} countdown={10} />
          <p className="mt-4 text-center">Everyday clothes, good light, just you in it.</p>
        </div>
      )}
      <p role="alert" className={problem ? alertBox : "hidden"}>
        {problem}
      </p>
      {preview && (
        <>
          {withOpenai && <input type="hidden" name="openai" value="on" />}
          <label className="flex cursor-pointer gap-3">
            <input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0 accent-accent" />
            <span>
              This is me and I&rsquo;m 18 or over. I agree to my photo being stored privately and sent to Google&rsquo;s
              AI to check it, cut me out, create my looks and draw the clothes I&rsquo;m wearing
              {withOpenai && ", and to OpenAI, through a company called fal, to create my looks"}.{" "}
              <Link href="/privacy" className="underline decoration-1 underline-offset-4">
                How we look after it
              </Link>
            </span>
          </label>
          <button disabled={pending} className={primaryButton}>
            {pending ? <Busy>Checking your photo</Busy> : "Use this photo"}
          </button>
          {!pending && (
            <button type="button" onClick={() => setPreview(null)} className={`${quietButton} self-start`}>
              Pick a different one
            </button>
          )}
        </>
      )}
      <p className="text-sm">Only you can see it, and you can delete it any time.</p>
    </form>
  );
}

"use client";

import { useActionState, useEffect, useState } from "react";
import { addGarmentLink, addGarmentPhoto, type FormState } from "@/app/actions";
import { primaryButton } from "@/components/button";
import { PhotoField } from "@/components/photo-field";
import { CATEGORIES } from "@/lib/categories";

const field = "min-h-13 w-full bg-white px-4 text-lg placeholder:text-ink/60";

/** Next.js keeps this page alive in the background, so start a clean form after each visit. */
export function AddForm({ sharedUrl }: { sharedUrl: string }) {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <Form key={`${visit} ${sharedUrl}`} sharedUrl={sharedUrl} />;
}

function Form({ sharedUrl }: { sharedUrl: string }) {
  const [source, setSource] = useState<"photo" | "link">(sharedUrl ? "link" : "photo");
  const [photo, setPhoto] = useState<File | null>(null);
  const [state, submit, pending] = useActionState(async (previous: FormState, formData: FormData) => {
    if (source === "link") return addGarmentLink(previous, formData);
    if (!photo) return { error: "Choose a photo first." };
    formData.set("photo", photo);
    return addGarmentPhoto(previous, formData);
  }, null);

  return (
    <form action={submit} className="mt-6 flex flex-col gap-6">
      <fieldset className="flex rounded-full bg-white p-1">
        <legend className="sr-only">Where it comes from</legend>
        {(
          [
            ["photo", "From a photo"],
            ["link", "From a link"],
          ] as const
        ).map(([value, label]) => (
          <label
            key={value}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full has-checked:bg-ink has-checked:font-bold has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
          >
            <input
              type="radio"
              name="source"
              className="sr-only"
              checked={source === value}
              onChange={() => setSource(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <div hidden={source !== "photo"}>
        <PhotoField label="Take or choose a photo" onPhoto={setPhoto} />
        <p className="mt-3">Lay it flat or hang it up, with the whole piece in the shot.</p>
        <label className="mt-6 block">
          <span className="mb-2 block font-bold">Name (optional)</span>
          <input name="name" maxLength={120} placeholder="Blue linen shirt" className={field} />
        </label>
      </div>
      {source === "link" && (
        <label className="block">
          <span className="mb-2 block font-bold">Product link</span>
          <input
            name="url"
            type="url"
            inputMode="url"
            required
            defaultValue={sharedUrl}
            placeholder="https://"
            className={field}
          />
          <span className="mt-3 block">We&rsquo;ll pick up the photo and name from the shop&rsquo;s page.</span>
        </label>
      )}

      <fieldset>
        <legend className="mb-2 font-bold">What is it?</legend>
        <div className="flex flex-col gap-1">
          {CATEGORIES.map(({ value, label, example }) => (
            <label
              key={value}
              className="flex min-h-13 cursor-pointer items-center gap-3 bg-white px-4 has-checked:bg-butter has-focus-visible:outline-3"
            >
              <input type="radio" name="category" value={value} required className="size-5 accent-ink" />
              <span className="font-bold">{label}</span>
              <span className="ml-auto text-right">{example}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {state?.error && (
        <p role="alert" className="bg-white px-4 py-3 text-tomato">
          {state.error}
        </p>
      )}
      <button disabled={pending} className={primaryButton}>
        {pending ? "Adding" : "Add to closet"}
      </button>
    </form>
  );
}

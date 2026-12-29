"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { cutOutAgain, deleteGarment, showPhotoInstead, updateGarment } from "@/app/actions";
import { alertBox, primaryButton, quietButton, screenTitle } from "@/components/button";
import { DetailFields, field, type DetailValues } from "@/components/detail-fields";
import type { CutoutState, GarmentDetails } from "@/lib/closet";
import { Busy } from "@/components/loaders";

type Props = { id: string; details: GarmentDetails; cutout: CutoutState; isCutout: boolean; canRetry: boolean; wished: boolean };

export function EditForm({ id, details, cutout, isCutout, canRetry, wished }: Props) {
  const router = useRouter();
  const [values, setValues] = useState<DetailValues>({
    name: details.name,
    category: details.category,
    type: details.type,
    wornBy: details.wornBy,
    colour: details.colour ?? "",
    brand: details.brand ?? "",
    size: details.size ?? "",
  });
  const [state, submit, saving] = useActionState(updateGarment.bind(null, id), null);
  const [busy, startBusy] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  const error = problem ?? state?.error;

  function remove() {
    if (!window.confirm(`Remove "${details.name}" from your ${wished ? "wishlist" : "closet"}?`)) return;
    startBusy(async () => {
      await deleteGarment(id);
      router.replace(wished ? "/wishlist" : "/");
    });
  }

  return (
    <form action={submit} className="flex flex-col gap-5">
      <h1 className={screenTitle}>Edit piece</h1>
      <DetailFields values={values} onChange={(change) => setValues((current) => ({ ...current, ...change }))} />
      <label className="block">
        <span className="mb-2 block font-semibold">Price</span>
        <input
          name="price"
          maxLength={30}
          autoComplete="off"
          placeholder="₹1,999"
          className={field}
          defaultValue={details.price ?? ""}
        />
        <span className="mt-1 block text-sm">{wished ? "People you share closets with see this too, in case they want to buy it for you." : "Only you see it. Your diary works out what each wear has cost."}</span>
      </label>
      <label className="block">
        <span className="mb-2 block font-semibold">Shop link</span>
        <input
          name="source_url"
          type="url"
          placeholder="https://"
          className={field}
          defaultValue={details.sourceUrl ?? ""}
        />
      </label>
      {details.sourceUrl && (
        <a href={details.sourceUrl} target="_blank" rel="noreferrer" className={`${quietButton} -mt-3 self-start`}>
          Open in shop
        </a>
      )}
      {cutout === "failed" && <p>We couldn&rsquo;t cut this one out, so it shows your photo.</p>}
      {error && (
        <p role="alert" className={alertBox}>
          {error}
        </p>
      )}
      <button disabled={saving || busy} className={primaryButton}>
        {saving ? <Busy>Saving</Busy> : "Save"}
      </button>
      <div className="flex flex-wrap gap-x-6">
        {canRetry && cutout !== "working" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => startBusy(async () => setProblem((await cutOutAgain(id))?.error ?? null))}
            className={quietButton}
          >
            {isCutout ? "Cut it out again" : "Cut out the cloth"}
          </button>
        )}
        {isCutout && (
          <button
            type="button"
            disabled={busy}
            onClick={() => startBusy(() => showPhotoInstead(id))}
            className={quietButton}
          >
            Use my photo instead
          </button>
        )}
        <button type="button" disabled={busy} onClick={remove} className={`${quietButton} text-alert`}>
          Remove
        </button>
      </div>
    </form>
  );
}

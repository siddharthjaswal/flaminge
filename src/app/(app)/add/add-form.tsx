"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { addGarment, describePhoto, readShopLink } from "@/app/actions";
import { alertBox, primaryButton, quietButton, screenTitle } from "@/components/button";
import { DetailFields, field, NO_DETAILS, type DetailValues } from "@/components/detail-fields";
import { PhotoButtons } from "@/components/photo-buttons";
import { Segmented } from "@/components/segmented";
import type { Category } from "@/lib/categories";
import { adviseSize, type Measured, type Owned } from "@/lib/style/sizes";
import { OTHER, typeOf } from "@/lib/clothing-types";
import { guessCategory } from "@/lib/guess-category";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { Several } from "./several";
import { Stage } from "./stage";
import { useSeveral } from "./use-several";
import { Busy } from "@/components/loaders";

type Picked = { file: File; preview: string };
/** Who filled a field in. A later answer only replaces one that is no more certain than itself. The AI sees what the
 *  shop wrote as well as the photo, so it knows better than the shop's page alone. */
const FROM = { shop: 1, photo: 2, person: 3 };
type Props = { sharedUrl: string; kind: Category | null; wanted: boolean; owned: Owned[]; measured: Measured | null };

/** Next.js keeps this page alive in the background, so start a clean form after each visit. */
export function AddForm(props: Props) {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <Form key={`${visit} ${props.sharedUrl} ${props.kind} ${props.wanted}`} {...props} />;
}

function Form({ sharedUrl, kind, wanted, owned, measured }: Props) {
  const several = useSeveral();
  const [wished, setWished] = useState(wanted);
  const [price, setPrice] = useState("");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [link, setLink] = useState(sharedUrl);
  const [values, setValues] = useState<DetailValues>({ ...NO_DETAILS, category: kind });
  const filledBy = useRef<Partial<Record<keyof DetailValues, number>>>({});
  const [sizeIsKnown, setSizeIsKnown] = useState(false);
  const latest = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [finding, startFinding] = useTransition();
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();

  // Until someone says otherwise, it's the size they most likely have.
  const advice = !sizeIsKnown && values.category ? adviseSize({ category: values.category, brand: values.brand }, owned, measured) : null;
  const shown = advice ? { ...values, size: advice.size } : values;

  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.preview)), [picked]);

  function fill(found: { [K in keyof DetailValues]?: DetailValues[K] | null }, from: number) {
    const change: Partial<DetailValues> = {};
    for (const key of Object.keys(found) as (keyof DetailValues)[]) {
      const value = found[key];
      if (!value || (filledBy.current[key] ?? 0) > from) continue;
      filledBy.current[key] = from;
      Object.assign(change, { [key]: value });
    }
    if (change.size) setSizeIsKnown(true);
    setValues((current) => {
      const next = { ...current, ...change };
      // They picked another category than the AI saw, so its type doesn't apply.
      const fits = next.type === OTHER || typeOf(next.type)?.category === next.category;
      return { ...next, type: fits ? next.type : null };
    });
  }

  function pick(file: File, shop?: { name: string | null; brand: string | null; url: string }) {
    setPicked({ file, preview: URL.createObjectURL(file) });
    setError(null);
    const turn = ++latest.current;
    const formData = new FormData();
    formData.set("photo", file);
    if (shop) {
      formData.set("shop_name", shop.name ?? "");
      formData.set("shop_brand", shop.brand ?? "");
      formData.set("shop_url", shop.url);
    }
    startReading(async () => {
      const details = await describePhoto(formData).catch(() => null);
      // The label in a shop's photo gives the size they photographed, not the one you have.
      if (details && turn === latest.current) fill({ ...details, size: shop ? null : details.size }, FROM.photo);
    });
  }

  /** One photo gets the full form. More than one goes to the list, along with the one already here. */
  async function pickFiles(files: File[]) {
    if (files.length > 1 || several.pieces.length) {
      several.add(picked ? [picked.file, ...files] : files);
      setPicked(null);
      return;
    }
    const [file] = files;
    try {
      pick(await shrinkPhoto(file));
    } catch {
      setError("That photo couldn't be opened. Try a JPEG or PNG.");
    }
  }

  function readLink(url: string) {
    startFinding(async () => {
      if (!url.trim()) return setError("Paste a link first.");
      setError(null);
      const found = await readShopLink(url.trim());
      if ("error" in found) return setError(found.error);
      const { photo, price: shopPrice, ...details } = found;
      setPrice(shopPrice ?? "");
      fill({ ...details, category: guessCategory(found.name ?? "") }, FROM.shop);
      if (picked) return; // Keep the person's own photo and take only the details.
      if (!photo) return setError("This shop kept its photo to itself. Take a screenshot of the item and add that.");
      const blob = await fetch(photo).then((r) => r.blob());
      pick(new File([blob], "photo.jpg", { type: "image/jpeg" }), { name: found.name, brand: found.brand, url: url.trim() });
    });
  }

  function save() {
    if (!picked) return setError("Add a photo or a shop link first.");
    if (!values.category) return setError("Choose what it is.");
    setError(null);
    const formData = new FormData();
    formData.set("photo", picked.file);
    formData.set("source_url", link);
    formData.set("price", price);
    if (wished) formData.set("wished", "yes");
    const { wornBy, ...rest } = shown;
    formData.set("worn_by", wornBy ?? "");
    for (const [key, value] of Object.entries(rest)) formData.set(key, value ?? "");
    startSaving(async () => setError((await addGarment(formData))?.error ?? null));
  }

  const start = useEffectEvent(() => {
    if (sharedUrl) readLink(sharedUrl);
  });
  useEffect(() => start(), []);

  // Lets people paste a copied picture anywhere on the page.
  const paste = useEffectEvent((event: ClipboardEvent) => {
    const files = [...(event.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
    if (files.length) pickFiles(files);
  });
  useEffect(() => {
    const listener = (event: ClipboardEvent) => paste(event);
    window.addEventListener("paste", listener);
    return () => window.removeEventListener("paste", listener);
  }, []);

  if (several.pieces.length) return <Several several={several} wished={wished} onWished={setWished} owned={owned} measured={measured} />;
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="mx-auto mt-5 grid w-full max-w-7xl flex-1 grid-cols-1 content-start gap-5 px-5 lg:mt-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-14 lg:gap-y-6 lg:px-8"
    >
      <h1 className={`${screenTitle} lg:col-start-2`}>Add clothes</h1>

      <div className="lg:col-start-1 lg:row-span-3 lg:row-start-1">
        <div
          className={`${picked || finding ? "h-[31dvh]" : "h-68"} max-h-96 lg:h-[calc(100dvh-10.5rem)] lg:max-h-[44rem] lg:min-h-96`}
        >
          <Stage
            preview={picked?.preview ?? null}
            busy={finding && !picked ? "Looking for the photo" : null}
            onFiles={pickFiles}
          >
            <PhotoButtons many onFiles={pickFiles} />
            <p className="max-w-72 text-balance">
              Any angle, up to 12 at once. We&rsquo;ll cut out the cloth, straighten it and hang it up.
            </p>
            <Link href="/add/selfie" className={quietButton}>
              Or take them from a selfie
            </Link>
          </Stage>
        </div>
        {picked && (
          <button
            type="button"
            onClick={() => {
              latest.current++;
              setPicked(null);
            }}
            className={`${quietButton} mx-auto block`}
          >
            Use a different photo
          </button>
        )}
      </div>

      <div className="flex flex-col gap-5 lg:col-start-2 lg:gap-6">
        <Segmented
          legend="Do you have it?"
          name="wished"
          value={wished ? "want" : "own"}
          onChange={(choice) => setWished(choice === "want")}
          options={[
            ["own", "I have it"],
            ["want", "I want it"],
          ]}
        />
        <div>
          <label htmlFor="link" className="mb-2 block font-semibold">
            Shop link (optional)
          </label>
          <div className="flex gap-2">
            <input
              id="link"
              type="url"
              inputMode="url"
              placeholder="https://"
              className={field}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                readLink(link);
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text").trim();
                if (!/^https?:\/\/\S+$/.test(text)) return;
                e.preventDefault();
                setLink(text);
                readLink(text);
              }}
            />
            <button
              type="button"
              disabled={finding}
              onClick={() => readLink(link)}
              className="min-h-13 shrink-0 rounded-pill bg-pick px-5 font-semibold text-on-pick disabled:opacity-60"
            >
              {finding ? <Busy>Reading</Busy> : "Fill in"}
            </button>
          </div>
        </div>
        <DetailFields
          values={shown}
          onChange={(change) => {
            for (const key of Object.keys(change) as (keyof DetailValues)[]) filledBy.current[key] = FROM.person;
            if (change.size !== undefined) setSizeIsKnown(true);
            setValues((current) => ({ ...current, ...change }));
            setError(null);
          }}
        />
        <p role="status" className="-mt-2 min-h-6">
          {reading
            ? "Reading the photo to fill these in"
            : advice
              ? `Size ${advice.size}: ${advice.why.charAt(0).toLowerCase()}${advice.why.slice(1)}. Change it if this one's different.`
              : "Google's AI checks photos, reads them and cuts out the piece."}
        </p>
      </div>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mx-5 -mb-14 bg-ground px-5 pt-3 pb-5 lg:static lg:col-start-2 lg:m-0 lg:self-start lg:p-0">
        <p role="alert" className={error ? `mb-3 ${alertBox}` : ""}>
          {error}
        </p>
        <button disabled={saving || (finding && !picked)} className={primaryButton}>
          {saving ? <Busy>Checking and adding</Busy> : wished ? "Add to wishlist" : "Add to closet"}
        </button>
      </div>
    </form>
  );
}

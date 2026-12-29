"use client";

import { useEffect, useEffectEvent, useState, useTransition } from "react";
import { addGarment, findLinkPhoto } from "@/app/actions";
import { alertBox, primaryButton, quietButton, screenTitle } from "@/components/button";
import { CategoryIcon } from "@/components/category-icon";
import { Segmented } from "@/components/segmented";
import { CATEGORIES, type Category } from "@/lib/categories";
import { guessCategory } from "@/lib/guess-category";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { Stage } from "./stage";

const field = "min-h-13 w-full bg-panel px-4 text-lg placeholder:text-ink/60";
const outlined =
  "flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-ink px-4 font-semibold whitespace-nowrap lg:px-6 has-focus-visible:outline-3 has-focus-visible:outline-offset-2";

type Source = "photo" | "link";
type Picked = { file: File; preview: string; link: string | null };

/** Next.js keeps this page alive in the background, so start a clean form after each visit. */
export function AddForm({ sharedUrl }: { sharedUrl: string }) {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <Form key={`${visit} ${sharedUrl}`} sharedUrl={sharedUrl} />;
}

function Form({ sharedUrl }: { sharedUrl: string }) {
  const [source, setSource] = useState<Source>(sharedUrl ? "link" : "photo");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [link, setLink] = useState(sharedUrl);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finding, startFinding] = useTransition();
  const [saving, startSaving] = useTransition();

  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.preview)), [picked]);

  function pick(file: File, from: string | null) {
    setPicked({ file, preview: URL.createObjectURL(file), link: from });
    setError(null);
  }

  async function pickFile(file: File | undefined) {
    if (!file) return;
    try {
      pick(await shrinkPhoto(file), null);
      setSource("photo");
    } catch {
      setError("That photo couldn't be opened. Try a JPEG or PNG.");
    }
  }

  function findPhoto(url: string) {
    startFinding(async () => {
      if (!url.trim()) return setError("Paste a link first.");
      setError(null);
      const found = await findLinkPhoto(url.trim());
      if ("error" in found) {
        setPicked(null);
        return setError(found.error);
      }
      const blob = await fetch(found.photo).then((r) => r.blob());
      pick(new File([blob], "photo.jpg", { type: "image/jpeg" }), url.trim());
      setName(found.name ?? "");
      setCategory((current) => current ?? guessCategory(found.name ?? ""));
    });
  }

  function save() {
    if (!picked) return setError(source === "link" ? "Find the photo first." : "Choose a photo first.");
    if (!category) return setError("Choose what it is.");
    setError(null);
    const formData = new FormData();
    formData.set("photo", picked.file);
    formData.set("name", name);
    formData.set("category", category);
    if (picked.link) formData.set("source_url", picked.link);
    startSaving(async () => setError((await addGarment(formData))?.error ?? null));
  }

  const start = useEffectEvent(() => {
    if (sharedUrl) findPhoto(sharedUrl);
  });
  useEffect(() => start(), []);

  // Lets people paste a copied picture anywhere on the page.
  const paste = useEffectEvent((event: ClipboardEvent) => {
    const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
    if (file) pickFile(file);
  });
  useEffect(() => {
    const listener = (event: ClipboardEvent) => paste(event);
    window.addEventListener("paste", listener);
    return () => window.removeEventListener("paste", listener);
  }, []);

  function changeSource(next: Source) {
    setSource(next);
    setPicked(null);
    setError(null);
  }

  const chooser = (label: string, camera = false) => (
    <label className={`${outlined} ${camera ? "hidden pointer-coarse:flex" : ""}`}>
      <input
        type="file"
        accept="image/*"
        capture={camera ? "environment" : undefined}
        className="sr-only"
        onChange={(e) => {
          pickFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {label}
    </label>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="mx-auto mt-5 grid w-full max-w-7xl flex-1 content-start gap-5 px-5 lg:mt-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-14 lg:gap-y-7 lg:px-8"
    >
      <div className="flex flex-col gap-5 lg:col-start-2 lg:gap-7">
        <h1 className={screenTitle}>Add clothes</h1>
        <Segmented
          legend="Where it comes from"
          name="source"
          value={source}
          onChange={changeSource}
          options={[
            ["photo", "From a photo"],
            ["link", "From a link"],
          ]}
        />
        {source === "link" && (
          <div>
            <label htmlFor="link" className="mb-2 block font-semibold">
              Product link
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
                  findPhoto(link);
                }}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text").trim();
                  if (!/^https?:\/\/\S+$/.test(text)) return;
                  e.preventDefault();
                  setLink(text);
                  findPhoto(text);
                }}
              />
              <button
                type="button"
                disabled={finding}
                onClick={() => findPhoto(link)}
                className="min-h-13 shrink-0 bg-pick px-5 font-semibold text-on-pick disabled:opacity-60"
              >
                Find
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-start-1 lg:row-span-3 lg:row-start-1">
        <div
          className={`${picked || finding ? "h-[31dvh]" : "h-52"} max-h-96 lg:h-[calc(100dvh-10.5rem)] lg:max-h-[44rem] lg:min-h-96`}
        >
          <Stage
            preview={picked?.preview ?? null}
            busy={finding ? "Looking for the photo" : null}
            onFile={(file) => pickFile(file)}
          >
            {source === "link" ? (
              <p className="max-w-60">Paste a link, and the shop&rsquo;s photo will hang here.</p>
            ) : (
              <>
                <div className="flex justify-center gap-2.5">
                  {chooser("Take photo", true)}
                  {chooser("Choose photo")}
                </div>
                <p className="max-w-72 pointer-coarse:hidden">Or drag one here, or paste it.</p>
                <p className="hidden max-w-72 pointer-coarse:block">Lay it flat, whole piece in the shot.</p>
              </>
            )}
          </Stage>
        </div>
        {picked && (
          <button type="button" onClick={() => setPicked(null)} className={`${quietButton} mx-auto block`}>
            {picked.link ? "Remove photo" : "Use a different photo"}
          </button>
        )}
      </div>

      <div className="flex flex-col gap-6 lg:col-start-2 lg:gap-7">
        <fieldset>
          <legend className="mb-2 font-semibold">What is it?</legend>
          <div className="grid grid-cols-5 gap-1.5 lg:gap-2">
            {CATEGORIES.map(({ value, label }) => (
              <label
                key={value}
                className="flex cursor-pointer flex-col items-center gap-1.5 bg-panel pt-3 pb-2 text-center text-[13px] whitespace-nowrap has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-focus-visible:outline-3 has-focus-visible:outline-offset-2 lg:pt-5 lg:pb-4 lg:text-base"
              >
                <input
                  type="radio"
                  name="category"
                  className="sr-only"
                  checked={category === value}
                  onChange={() => {
                    setCategory(value);
                    setError(null);
                  }}
                />
                <CategoryIcon category={value} className="size-8 lg:size-11" />
                {label}
              </label>
            ))}
          </div>
          <p className="mt-2 min-h-6">
            {CATEGORIES.find((c) => c.value === category)?.example ?? "Pick one so it hangs on the right rail."}
          </p>
        </fieldset>
        <label className="block">
          <span className="mb-2 block font-semibold">Name (optional)</span>
          <input
            maxLength={120}
            placeholder="Blue linen shirt"
            className={field}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      </div>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mx-5 -mb-14 bg-ground px-5 pt-3 pb-5 lg:static lg:col-start-2 lg:m-0 lg:self-start lg:p-0">
        <p role="alert" className={error ? `mb-3 ${alertBox}` : ""}>
          {error}
        </p>
        <button disabled={saving || finding} className={primaryButton}>
          {saving ? "Adding" : "Add to closet"}
        </button>
      </div>
    </form>
  );
}

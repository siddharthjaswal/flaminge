"use client";

import { useEffect, useState } from "react";
import type { StickerKind } from "@/lib/sticker";
import { primaryButton, quietButton } from "./button";
import { Logo } from "./logo";
import { Segmented } from "./segmented";

/** One version of the sticker, and where it's made. */
export type StickerChoice = { kind: StickerKind; src: string };
type Files = { src: string; webp: File; png: File };

const KIND_NAMES: Record<StickerKind, string> = { half: "Half", full: "Full", clothes: "Clothes" };

/** `viewId` is the view of the look they want on it, or null for the look itself. */
export const lookStickers = (lookId: string, kinds: StickerKind[], viewId: string | null): StickerChoice[] =>
  kinds.map((kind) => ({ kind, src: `/looks/${lookId}/sticker/${kind}?${viewId ? `view=${viewId}` : ""}` }));

/** Shows a sticker, and sends, copies or saves it. */
export function Sticker({ name, choices }: { name: string; choices: StickerChoice[] }) {
  const [{ kind, src }, setChoice] = useState(choices[0]);
  const [files, setFiles] = useState<Files | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const ready = files?.src === src ? files : null;

  // Fetched ahead of the tap: phones only open the share sheet straight after one.
  useEffect(() => {
    let current = true;
    const get = async (type: "webp" | "png") => {
      const response = await fetch(type === "png" ? `${src}${src.includes("?") ? "&" : "?"}png` : src);
      if (!response.ok) throw new Error(`Sticker answered ${response.status}`);
      return new File([await response.blob()], `flamingle-${kind}.${type}`, { type: `image/${type}` });
    };
    Promise.all([get("webp"), get("png")])
      .then(([webp, png]) => current && setFiles({ src, webp, png }))
      .catch(() => current && setNote("The sticker didn't load. Close this and try again."));
    return () => {
      current = false;
    };
  }, [src, kind]);

  // WebP is the format chat apps use for stickers. Where it can't be sent, a see-through PNG can.
  const sendable = ready && [ready.webp, ready.png].find((file) => navigator.canShare?.({ files: [file] }));

  async function send() {
    if (!sendable) return;
    try {
      await navigator.share({ files: [sendable] });
    } catch (problem) {
      // Closing the share sheet isn't a problem. Anything else is.
      if ((problem as Error).name !== "AbortError") setNote("That didn't open. Save the sticker and send it from there.");
    }
  }

  async function copy() {
    if (!ready) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": ready.png })]);
      setNote("Copied. Paste it into a chat.");
    } catch {
      setNote("This browser can't copy pictures. Save the sticker instead.");
    }
  }

  function save() {
    if (!ready) return;
    const url = URL.createObjectURL(ready.png);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${name.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60)}-sticker.png`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNote("Saved. In WhatsApp, open Stickers, tap Create and pick it.");
  }

  return (
    <section>
      <h2 className="text-2xl font-semibold">Send a sticker</h2>
      {choices.length > 1 && (
        <Segmented
          legend="What's on it"
          name="sticker"
          className="mt-4"
          value={kind}
          onChange={(next) => {
            setChoice(choices.find((c) => c.kind === next)!);
            setNote(null);
          }}
          options={choices.map((c) => [c.kind, KIND_NAMES[c.kind]] as const)}
        />
      )}
      {/* Chat apps show stickers on all sorts of colours. This one is plain enough to see the white edge. */}
      <div className="mt-3 grid h-64 place-items-center bg-[#8a9a9e] p-3">
        {!ready && !note && <Logo nodding className="appear w-20" />}
        {ready && (
        /* eslint-disable-next-line @next/next/no-img-element -- made for this person on request, so there's nothing to optimise */
        <img src={src} alt={`Sticker of ${name}`} className="max-h-full" height={232} width={232} />
        )}
      </div>
      {sendable && (
        <button type="button" onClick={send} className={`${primaryButton} mt-4`}>
          Send sticker
        </button>
      )}
      <div className="mt-2 flex gap-6">
        <button type="button" disabled={!ready} onClick={copy} className={quietButton}>
          Copy
        </button>
        <button type="button" disabled={!ready} onClick={save} className={quietButton}>
          Save
        </button>
      </div>
      <p role="status" className="mt-1 min-h-6">
        {note ?? "It arrives as a sticker in WhatsApp. Some other apps show it as a picture."}
      </p>
    </section>
  );
}

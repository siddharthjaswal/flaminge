"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { StickerKind } from "@/lib/sticker";
import { primaryButton, quietButton } from "./button";
import { Logo } from "./logo";
import { Segmented } from "./segmented";

/** One version of the sticker, and where it's made. */
export type StickerChoice = { kind: StickerKind; src: string };
type Files = { src: string; /** See-through. */ png: File; /** With a background, for sending as a photo. */ card: File };

const KIND_NAMES: Record<StickerKind, string> = { half: "Half", full: "Full", clothes: "Clothes" };

/** `viewId` is the view of the look they want on it, or null for the look itself. */
export const lookStickers = (lookId: string, kinds: StickerKind[], viewId: string | null): StickerChoice[] =>
  kinds.map((kind) => ({ kind, src: `/looks/${lookId}/sticker/${kind}?${viewId ? `view=${viewId}` : ""}` }));

type Device = "iphone" | "android" | "computer";
/** iPads call themselves Macs, but no Mac has a touch screen. */
function thisDevice(): Device {
  if (/android/i.test(navigator.userAgent)) return "android";
  return /iphone|ipad/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 ? "iphone" : "computer";
}
const useDevice = () => useSyncExternalStore<Device | null>(() => () => {}, thisDevice, () => null);

/**
 * WhatsApp makes a photo of anything a website shares, and photos can't be see-through. Only a sticker made in
 * WhatsApp itself keeps its shape, so this says how, in the way that's shortest on the device they're holding.
 */
const HOW: Record<Device, { first: "copy" | "save"; steps: string[] }> = {
  iphone: { first: "copy", steps: ["Tap Copy sticker.", "Open the chat, hold the message box and tap Paste.", "Choose to send it as a sticker."] },
  android: { first: "save", steps: ["Tap Save sticker.", "In the chat, open the emoji button, then Stickers, then Create.", "Pick the sticker you saved."] },
  computer: { first: "save", steps: ["Click Save sticker.", "In the chat, open the emoji button, then Stickers, then Create.", "Pick the sticker you saved."] },
};

/** Shows a sticker, and helps it into a chat: as a real sticker, or as a picture. */
export function Sticker({ name, choices }: { name: string; choices: StickerChoice[] }) {
  const [{ kind, src }, setChoice] = useState(choices[0]);
  const [files, setFiles] = useState<Files | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const how = HOW[useDevice() ?? "computer"];
  const ready = files?.src === src ? files : null;

  // Fetched ahead of the tap: phones only open the share sheet straight after one.
  useEffect(() => {
    let current = true;
    const get = async (format: "png" | "card") => {
      const response = await fetch(`${src}${src.includes("?") ? "&" : "?"}${format}`);
      if (!response.ok) throw new Error(`Sticker answered ${response.status}`);
      const type = format === "card" ? "jpeg" : "png";
      return new File([await response.blob()], `flamingle-${kind}.${type === "jpeg" ? "jpg" : type}`, { type: `image/${type}` });
    };
    Promise.all([get("png"), get("card")])
      .then(([png, card]) => current && setFiles({ src, png, card }))
      .catch(() => current && setNote("The sticker didn't load. Close this and try again."));
    return () => {
      current = false;
    };
  }, [src, kind]);

  async function copy() {
    if (!ready) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": ready.png })]);
      setNote("Copied.");
    } catch {
      setNote("This browser can't copy pictures. Save the sticker instead.");
    }
  }

  function save(file: File, ending: string) {
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${name.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60)}-${ending}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNote("Saved.");
  }

  async function sendPicture() {
    if (!ready) return;
    if (!navigator.canShare?.({ files: [ready.card] })) return save(ready.card, "picture.jpg");
    try {
      await navigator.share({ files: [ready.card] });
    } catch (problem) {
      // Closing the share sheet isn't a problem. Anything else is.
      if ((problem as Error).name !== "AbortError") save(ready.card, "picture.jpg");
    }
  }

  const saveSticker = () => ready && save(ready.png, "sticker.png");
  const [main, other] = how.first === "copy" ? ([["Copy sticker", copy], ["Save sticker", saveSticker]] as const) : ([["Save sticker", saveSticker], ["Copy sticker", copy]] as const);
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
      <div className="mt-3 grid h-64 place-items-center rounded-corner bg-[#8a9a9e] p-3">
        {!ready && !note && <Logo nodding className="appear w-20" />}
        {ready && (
        /* eslint-disable-next-line @next/next/no-img-element -- made for this person on request, so there's nothing to optimise */
        <img src={src} alt={`Sticker of ${name}`} className="max-h-full" height={232} width={232} />
        )}
      </div>
      <h3 className="mt-5 font-semibold">As a WhatsApp sticker</h3>
      <ol className="mt-1 list-decimal pl-5">
        {how.steps.map((step) => (
          <li key={step} className="mt-1">
            {step}
          </li>
        ))}
      </ol>
      <button type="button" disabled={!ready} onClick={main[1]} className={`${primaryButton} mt-3`}>
        {main[0]}
      </button>
      <div className="mt-1 flex flex-wrap items-center gap-x-6">
        <button type="button" disabled={!ready} onClick={other[1]} className={quietButton}>
          {other[0]}
        </button>
        <button type="button" disabled={!ready} onClick={sendPicture} className={quietButton}>
          Send as a picture
        </button>
      </div>
      <p role="status" className="mt-1 min-h-6">
        {note}
      </p>
    </section>
  );
}

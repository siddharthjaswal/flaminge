"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { shareLook, stopSharingLook } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Segmented } from "@/components/segmented";
import type { StickerKind } from "@/lib/sticker";

type Props = {
  lookId: string;
  name: string;
  /** The link, while the look is being shared. */
  link: string | null;
  kinds: StickerKind[];
};

const KIND_NAMES: Record<StickerKind, string> = { half: "Half", full: "Full", clothes: "Clothes" };

export function ShareLook(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-14 w-full items-center justify-center rounded-pill border border-ink px-6 text-lg font-semibold"
      >
        Share this look
      </button>
      {open && <ShareDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function ShareDialog({ lookId, name, link, kinds, onClose }: Props & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label="Share this look"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto max-h-[92dvh] w-[min(28rem,calc(100vw-1.5rem))] overflow-y-auto bg-ground text-ink backdrop:bg-black/70"
    >
      <div className="flex flex-col gap-9 p-5">
        {kinds.length > 0 && <Sticker lookId={lookId} name={name} kinds={kinds} />}
        <ShareLink lookId={lookId} name={name} link={link} />
        <button type="button" onClick={onClose} className={`${quietButton} self-start`}>
          Close
        </button>
      </div>
    </dialog>
  );
}

type Files = { kind: StickerKind; webp: File; png: File };

function Sticker({ lookId, name, kinds }: Pick<Props, "lookId" | "name" | "kinds">) {
  const [kind, setKind] = useState(kinds[0]);
  const [files, setFiles] = useState<Files | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const src = `/looks/${lookId}/sticker/${kind}`;
  const ready = files?.kind === kind ? files : null;

  // Fetched ahead of the tap: phones only open the share sheet straight after one.
  useEffect(() => {
    let current = true;
    const get = async (type: "webp" | "png") => {
      const response = await fetch(`${src}${type === "png" ? "?png" : ""}`);
      if (!response.ok) throw new Error(`Sticker answered ${response.status}`);
      return new File([await response.blob()], `flamingle-${kind}.${type}`, { type: `image/${type}` });
    };
    Promise.all([get("webp"), get("png")])
      .then(([webp, png]) => current && setFiles({ kind, webp, png }))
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
      {kinds.length > 1 && (
        <Segmented
          legend="What's on it"
          name="sticker"
          className="mt-4"
          value={kind}
          onChange={(next) => {
            setKind(next);
            setNote(null);
          }}
          options={kinds.map((k) => [k, KIND_NAMES[k]] as const)}
        />
      )}
      {/* Chat apps show stickers on all sorts of colours. This one is plain enough to see the white edge. */}
      <div className="mt-3 grid h-64 place-items-center bg-[#8a9a9e] p-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- made for this person on request, so there's nothing to optimise */}
        <img src={src} alt={`Sticker of ${name}`} className="max-h-full" height={232} width={232} />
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
        {note ?? "Some chat apps show it as a picture. Save it to turn it into a sticker there."}
      </p>
    </section>
  );
}

function ShareLink({ lookId, name, link }: Pick<Props, "lookId" | "name" | "link">) {
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function send() {
    if (!link) return;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: name, url: link });
      else {
        await navigator.clipboard.writeText(link);
        setNote("Copied. Paste it into a chat.");
      }
    } catch (problem) {
      if ((problem as Error).name !== "AbortError") setNote("Press and hold the link to copy it.");
    }
  }

  return (
    <section>
      <h2 className="text-2xl font-semibold">Send a link</h2>
      <p className="mt-2">
        {link
          ? "Anyone with this link can see this look and what's in it."
          : "Makes a page with this picture and what you're wearing. Anyone with the link can see it, without an account. Your name isn't on it, and you can switch it off."}
      </p>
      {error && (
        <p role="alert" className={`mt-3 ${alertBox}`}>
          {error}
        </p>
      )}
      {link ? (
        <>
          <input
            readOnly
            aria-label="Link to this look"
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className={`${field} mt-3 text-base`}
          />
          <button type="button" onClick={send} className={`${primaryButton} mt-3`}>
            Send link
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await stopSharingLook(lookId);
                setNote("Switched off. The old link doesn't work any more.");
              })
            }
            className={`${quietButton} mt-2 text-alert`}
          >
            {pending ? "Switching off" : "Stop sharing"}
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const made = await shareLook(lookId);
              setError("error" in made ? made.error : null);
              setNote(null);
            })
          }
          className={`${primaryButton} mt-4`}
        >
          {pending ? "Making a link" : "Make a link"}
        </button>
      )}
      <p role="status" className="mt-2 empty:hidden">
        {note}
      </p>
    </section>
  );
}

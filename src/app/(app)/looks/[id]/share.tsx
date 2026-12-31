"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { shareLook, stopSharingLook } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Dialog } from "@/components/dialog";
import { lookStickers, Sticker } from "@/components/sticker";
import type { StickerKind } from "@/lib/sticker";
import { useShowing } from "./views";
import { Busy } from "@/components/loaders";

type Props = {
  lookId: string;
  name: string;
  /** The link, while the look is being shared. */
  link: string | null;
  /** False while it has a friend's piece in it that they haven't lent. */
  canSend: boolean;
  kinds: StickerKind[];
  /** The pictures that were made as stickers. They're already from the waist up. */
  reactions: string[];
};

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

function ShareDialog({ lookId, name, link, canSend, kinds, reactions, onClose }: Props & { onClose: () => void }) {
  const { viewId } = useShowing();
  const shown = viewId && reactions.includes(viewId) ? kinds.filter((kind) => kind !== "half") : kinds;
  return (
    <Dialog label="Share this look" onClose={onClose}>
      {canSend && shown.length > 0 && <Sticker name={name} choices={lookStickers(lookId, shown, viewId)} />}
      {canSend ? (
        <ShareLink lookId={lookId} name={name} link={link} />
      ) : (
        <section>
          <h2 className="text-2xl font-semibold">Not to send yet</h2>
          <p className="mt-2">
            This look has a friend&rsquo;s piece in it. Once they lend it to you, you can send it as a sticker or a link.
          </p>
          <p className="mt-2">Until then you can still show it to your friends in the app, if you choose to.
          </p>
          <Link href="/borrowing" className={`${quietButton} mt-2 inline-flex items-center`}>
            See what you&rsquo;ve asked for
          </Link>
        </section>
      )}
    </Dialog>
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
            {pending ? <Busy>Switching off</Busy> : "Stop sharing"}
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
          {pending ? <Busy>Making a link</Busy> : "Make a link"}
        </button>
      )}
      <p role="status" className="mt-2 empty:hidden">
        {note}
      </p>
    </section>
  );
}

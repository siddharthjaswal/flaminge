"use client";

import { useState, useTransition } from "react";
import { leaveTogether, makeTogether } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { Dialog } from "@/components/dialog";
import { Busy } from "@/components/loaders";
import { Sticker } from "@/components/sticker";

const outlined = "flex min-h-14 w-full items-center justify-center rounded-pill border border-ink px-6 text-lg font-semibold";

export function Make({ id, again, enabled }: { id: string; again: boolean; enabled: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div>
      {error && (
        <p role="alert" className={`mb-3 ${alertBox}`}>
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pending || !enabled}
        onClick={() => startTransition(async () => setError((await makeTogether(id))?.error ?? null))}
        className={again ? outlined : primaryButton}
      >
        {pending ? <Busy>Calling everyone in</Busy> : again ? "Make it again" : "Make our picture"}
      </button>
      <p className="mt-2 text-sm">Uses one of your AI pictures.</p>
    </div>
  );
}

/** They already see it in the app. A nudge in a chat is quicker. */
export function SendInvite({ link }: { link: string }) {
  const [note, setNote] = useState<string | null>(null);
  async function send() {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "Pick your outfit for our look together", url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setNote("Copied. Paste it in a message to them.");
      }
    } catch (problem) {
      if ((problem as Error).name !== "AbortError") setNote(`Send them this: ${link}`);
    }
  }
  return (
    <div>
      <button type="button" onClick={send} className={outlined}>
        Send them the link
      </button>
      <p role="status" className="mt-2 text-sm">
        {note ?? "It only opens for the people you asked."}
      </p>
    </div>
  );
}

export function TogetherSticker({ id, version, name }: { id: string; version: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={primaryButton}>
        Send as a sticker
      </button>
      {open && (
        <Dialog label={`Sticker: ${name}`} onClose={() => setOpen(false)}>
          <Sticker name={name} choices={[{ kind: "full", src: `/together/${id}/sticker?${version.split("?")[1] ?? ""}` }]} />
        </Dialog>
      )}
    </>
  );
}

export function Leave({ id, hasPicture, isMine }: { id: string; hasPicture: boolean; isMine: boolean }) {
  const [pending, startTransition] = useTransition();
  const label = isMine ? "Call it off" : hasPicture ? "Take me out" : "No thanks";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        const question = hasPicture ? "This deletes the picture for everyone in it. Go ahead?" : "End this for everyone?";
        if (window.confirm(question)) startTransition(() => leaveTogether(id));
      }}
      className={`${quietButton} self-start text-alert`}
    >
      {pending ? <Busy>Ending it</Busy> : label}
    </button>
  );
}

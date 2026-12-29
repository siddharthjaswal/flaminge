"use client";

import { useState, useTransition } from "react";
import { askFriends, stopAsking } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Busy } from "@/components/loaders";

/** Sends the looks to a chat for friends to vote on. */
export function AskFriends({ lookIds, running }: { lookIds: string[]; running: { token: string; link: string } | null }) {
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function send(link: string) {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "Which one should I wear?", url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setNote("Copied. Paste it in a chat.");
      }
    } catch (problem) {
      if ((problem as Error).name !== "AbortError") setNote("Press and hold the link to copy it.");
    }
  }

  return (
    <section className="mt-10 max-w-md">
      <h2 className="text-2xl font-semibold">Ask your friends</h2>
      <p className="mt-2">
        {running
          ? "Anyone with this link can see these looks and vote. It lasts a week."
          : "Makes a link where they tap the one they like best. No account needed. Your name isn't on it, and you can switch it off."}
      </p>
      {error && (
        <p role="alert" className={`mt-3 ${alertBox}`}>
          {error}
        </p>
      )}
      {running ? (
        <>
          <input
            readOnly
            aria-label="Link to the vote"
            value={running.link}
            onFocus={(e) => e.currentTarget.select()}
            className={`${field} mt-3 text-base`}
          />
          <button type="button" onClick={() => send(running.link)} className={`${primaryButton} mt-3`}>
            Send link
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(() => stopAsking(running.token))}
            className={`${quietButton} mt-2 text-alert`}
          >
            {pending ? <Busy>Ending it</Busy> : "End the vote"}
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const made = await askFriends(lookIds);
              setError("error" in made ? made.error : null);
            })
          }
          className={`${primaryButton} mt-4`}
        >
          {pending ? <Busy>Making a link</Busy> : "Start a vote"}
        </button>
      )}
      <p role="status" className="mt-2 empty:hidden">
        {note}
      </p>
    </section>
  );
}

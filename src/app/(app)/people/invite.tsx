"use client";

import { useEffect, useState, useTransition } from "react";
import { inviteFriend } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Segmented } from "@/components/segmented";
import type { FriendKind } from "@/lib/closet";
import { Busy } from "@/components/loaders";

/** Next.js keeps this page alive in the background, so a used link doesn't linger after a visit. */
export function Invite() {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <InviteForm key={visit} />;
}

function InviteForm() {
  const [kind, setKind] = useState<FriendKind>("bestie");
  const [link, setLink] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function make() {
    startTransition(async () => {
      const made = await inviteFriend(kind);
      setError("error" in made ? made.error : null);
      setLink("link" in made ? made.link : null);
    });
  }

  async function send() {
    if (!link) return;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "Share closets on Flamingle", url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setNote("Copied. Paste it in a message to them.");
      }
    } catch (problem) {
      // Closing the share sheet isn't a problem. Anything else is.
      if ((problem as Error).name !== "AbortError") setNote("Press and hold the link to copy it.");
    }
  }

  return (
    <section className="rounded-corner border border-line p-5">
      <h2 className="text-xl font-semibold">Invite someone</h2>
      {link ? (
        <>
          <p className="mt-2">Send this link to one person. It works once, for 7 days.</p>
          <input
            readOnly
            aria-label="Invite link"
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className={`${field} mt-3 text-base`}
          />
          <button type="button" onClick={send} className={`${primaryButton} mt-3`}>
            Send link
          </button>
          <p role="status" className="mt-2 empty:hidden">
            {note}
          </p>
          <button
            type="button"
            onClick={() => {
              setLink(null);
              setNote(null);
            }}
            className={`${quietButton} mt-1`}
          >
            Invite someone else
          </button>
        </>
      ) : (
        <>
          <Segmented
            legend="Who are they?"
            name="friend-kind"
            className="mt-4"
            value={kind}
            onChange={setKind}
            options={[
              ["bestie", "Bestie"],
              ["partner", "Partner"],
              ["friend", "Friend"],
            ]}
          />
          {error && (
            <p role="alert" className={`mt-3 ${alertBox}`}>
              {error}
            </p>
          )}
          <button type="button" disabled={pending} onClick={make} className={`${primaryButton} mt-4`}>
            {pending ? <Busy>Making a link</Busy> : "Make an invite link"}
          </button>
          <p className="mt-3 text-sm">Nothing is shared until they open the link and agree.</p>
        </>
      )}
    </section>
  );
}

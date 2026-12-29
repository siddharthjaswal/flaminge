"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { checkSelfie, openSelfie, takeFromSelfie } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { Busy, HangerRail } from "@/components/loaders";
import { Photo } from "@/components/photo";
import { PhotoButtons } from "@/components/photo-buttons";
import type { SelfiePiece } from "@/lib/selfie";
import { shrinkPhoto } from "@/lib/shrink-photo";

const MOST = 6;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Selfie = {
  key: number;
  file: File;
  preview: string;
  state: "reading" | "ready" | "refused" | "drawing" | "done";
  pieces: (SelfiePiece & { on: boolean })[];
  error: string | null;
  added: string[];
  missed: string[];
};

/** Next.js keeps this page alive in the background, so start clean after each visit. */
export function FromSelfies() {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <Selfies key={visit} />;
}

function Selfies() {
  const [selfies, setSelfies] = useState<Selfie[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nextKey = useRef(0);
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const change = (key: number, update: Partial<Selfie>) =>
    setSelfies((all) => all.map((s) => (s.key === key ? { ...s, ...update } : s)));

  async function add(files: File[]) {
    const room = MOST - selfies.length;
    setNotice(files.length > room ? `${MOST} photos at a time is the most.` : null);
    const added: Selfie[] = [];
    for (const file of files.slice(0, room)) {
      const small = await shrinkPhoto(file).catch(() => null);
      if (!small) {
        setNotice("One photo couldn't be opened. Try a JPEG or PNG.");
        continue;
      }
      const preview = URL.createObjectURL(small);
      previews.current.add(preview);
      added.push({ key: nextKey.current++, file: small, preview, state: "reading", pieces: [], error: null, added: [], missed: [] });
    }
    setSelfies((all) => [...all, ...added]);
    // One after another, so a piece worn in two selfies is only ticked once.
    const found: string[] = selfies.flatMap((s) => s.pieces.map((p) => p.name));
    for (const { key, file } of added) {
      const formData = new FormData();
      formData.set("photo", file);
      for (const name of found) formData.append("found", name);
      const read = await openSelfie(formData).catch(() => ({ error: "The connection dropped. Try this one again." }));
      if ("error" in read) change(key, { state: "refused", error: read.error });
      else {
        found.push(...read.pieces.map((p) => p.name));
        change(key, { state: "ready", pieces: read.pieces.map((p) => ({ ...p, on: !p.have })) });
      }
    }
  }

  async function take() {
    setBusy(true);
    setNotice(null);
    for (const selfie of selfies) {
      const pieces = selfie.pieces.filter((p) => p.on);
      if (selfie.state !== "ready" || !pieces.length) continue;
      change(selfie.key, { state: "drawing", error: null });
      const formData = new FormData();
      formData.set("photo", selfie.file);
      formData.set("pieces", JSON.stringify(pieces));
      const started = await takeFromSelfie(formData).catch(() => ({ error: "The connection dropped. Try again." }));
      if ("error" in started) {
        change(selfie.key, { state: "ready", error: started.error });
        break;
      }
      for (;;) {
        await pause(2500);
        // One missed answer on a phone isn't the end of it.
        const job = await checkSelfie(started.job).catch(() => ({ state: "working" as const }));
        if (job?.state === "working") continue;
        if (job) change(selfie.key, { state: "done", added: job.added, missed: job.missed });
        else change(selfie.key, { state: "ready", error: "That stopped halfway. Check your closet, then try the rest again." });
        break;
      }
    }
    setBusy(false);
  }

  const chosen = selfies.filter((s) => s.state === "ready").flatMap((s) => s.pieces.filter((p) => p.on)).length;
  const added = selfies.flatMap((s) => s.added).length;
  return (
    <div className="mt-3 flex flex-1 flex-col gap-6">
      <p className="max-w-xl text-lg">
        Mirror pictures, outfit selfies, that one from the lift. We find the clothes you&rsquo;re wearing and hang them in
        your closet.
      </p>
      {selfies.map((selfie) => (
        <article key={selfie.key} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-4 bg-panel p-4 lg:grid-cols-[12rem_minmax(0,1fr)]">
          <div className="relative self-start overflow-hidden">
            <Photo eager src={selfie.preview} alt="Your selfie" className="h-auto w-full" />
            {(selfie.state === "reading" || selfie.state === "drawing") && (
              <span aria-hidden className="steam absolute inset-0" />
            )}
          </div>
          <div className="min-w-0">
            {selfie.state === "reading" && <HangerRail className="py-6">Seeing what you&rsquo;re wearing</HangerRail>}
            {selfie.state === "drawing" && (
              <HangerRail className="py-6">Hanging it all up. This takes about 30 seconds.</HangerRail>
            )}
            {selfie.error && <p className="mb-3 font-semibold text-alert">{selfie.error}</p>}
            {selfie.state === "ready" && (
              <ul>
                {selfie.pieces.map((piece, i) => (
                  <li key={i}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-accent"
                        checked={piece.on}
                        disabled={busy}
                        onChange={() =>
                          change(selfie.key, {
                            pieces: selfie.pieces.map((p, j) => (i === j ? { ...p, on: !p.on } : p)),
                          })
                        }
                      />
                      <span>
                        {piece.name}
                        {piece.have && <span className="block text-sm">Looks like one you have</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {selfie.state === "done" && (
              <>
                {selfie.added.length > 0 && (
                  <p>
                    <strong className="font-semibold">In your closet:</strong> {selfie.added.join(", ")}
                  </p>
                )}
                {selfie.missed.length > 0 && (
                  <p className="mt-2">
                    <strong className="font-semibold">Didn&rsquo;t come out right:</strong> {selfie.missed.join(", ")}. Take
                    a photo of the piece on its own instead.
                  </p>
                )}
              </>
            )}
            {!busy && (selfie.state === "ready" || selfie.state === "refused") && (
              <button
                type="button"
                onClick={() => setSelfies((all) => all.filter((s) => s.key !== selfie.key))}
                className={quietButton}
              >
                Remove photo
              </button>
            )}
          </div>
        </article>
      ))}

      {selfies.length < MOST && !busy && (
        <div className={selfies.length ? "lg:w-fit" : "bg-panel px-4 py-12"}>
          <PhotoButtons many countdown={5} onFiles={add} />
        </div>
      )}
      <p className="max-w-xl text-sm">
        Google&rsquo;s AI looks at the photo and draws the clothes. We don&rsquo;t keep the selfie. Only photos of you, and
        only if you&rsquo;re over 18.
      </p>
      {notice && (
        <p role="alert" className={alertBox}>
          {notice}
        </p>
      )}
      {(chosen > 0 || busy) && (
        <div className="max-w-md">
          <button type="button" disabled={busy} onClick={take} className={primaryButton}>
            {busy ? <Busy>Hanging them up</Busy> : `Add ${chosen} ${chosen === 1 ? "piece" : "pieces"} to closet`}
          </button>
          <p className="mt-2 text-sm">One piece uses one AI picture. Two to four from the same photo use two.</p>
        </div>
      )}
      {!busy && !chosen && added > 0 && (
        <Link href="/" className={`${primaryButton} max-w-md`}>
          Go to your closet
        </Link>
      )}
    </div>
  );
}

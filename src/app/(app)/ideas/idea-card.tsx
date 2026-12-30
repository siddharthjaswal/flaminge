"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { keepIdea, tryHere } from "@/app/actions";
import { quietButton } from "@/components/button";
import { Dialog } from "@/components/dialog";
import { Working } from "@/components/loaders";
import { FlatLay } from "@/components/flat-lay";
import { Scene } from "@/components/scene";
import { WearButton } from "@/components/wear-button";
import { lookStickers, Sticker, type StickerChoice } from "@/components/sticker";
import type { Idea, Look } from "@/lib/closet";
import { occasionName } from "@/lib/occasions";
import { useQuickPreview } from "@/lib/quick-preview";

type Props = {
  idea: Idea;
  look: Look | null;
  hasPhoto: boolean;
  /** Their cut-out, to show the outfit on them straight away. */
  bodyUrl?: string | null;
  showOccasion?: boolean;
  /** For a pick that isn't stored anywhere yet. */
  onSave?: () => Promise<void>;
  /** "Not for me". Only for picks, which can be replaced by another. */
  onNo?: () => Promise<void>;
};

const pill =
  "flex min-h-12 w-full items-center justify-center rounded-pill bg-accent px-4 text-center text-lg font-semibold text-on-accent disabled:opacity-60";

export function IdeaCard({ idea, look, hasPhoto, bodyUrl, showOccasion, onSave, onNo }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [trying, startTrying] = useTransition();
  const [keeping, startKeeping] = useTransition();
  const [canDress, setCanDress] = useState(true);
  const preview = useQuickPreview();
  const [stickerOpen, setStickerOpen] = useState(false);
  const ids = idea.garments.map((g) => g.id);
  const worn = look?.state === "done" && look.imageUrl;
  const working = trying || look?.state === "working";

  // Just the clothes, and them too once they've tried it on.
  const stickers: StickerChoice[] = [
    ...(!onSave && idea.garments.every((g) => g.isCutout && !g.wished)
      ? [{ kind: "clothes" as const, src: `/ideas/${idea.id}/sticker` }]
      : []),
    ...(worn && look.isCutout && look.canSend ? lookStickers(look.id, ["half", "full"], null) : []),
  ];

  return (
    <article className="flex h-full flex-col">
      <div className="relative overflow-hidden">
        {worn ? (
          <Link href={`/looks/${look.id}`} aria-label={`Open the look: ${idea.name}`} className="block">
            <Scene src={worn} alt={`You in ${idea.name}`} isCutout={look.isCutout} className="aspect-[4/5] w-full" />
          </Link>
        ) : preview && canDress && bodyUrl ? (
          <Scene
            src={bodyUrl}
            alt="You"
            isCutout
            wearing={idea.garments}
            onDressed={setCanDress}
            className={`aspect-[4/5] w-full ${working ? "opacity-60" : ""}`}
          />
        ) : (
          <FlatLay garments={idea.garments} className={`aspect-[4/5] w-full ${working ? "opacity-60" : ""}`} />
        )}
        {working && <Working>Getting dressed</Working>}
      </div>
      {showOccasion && <p className="mt-4 -mb-3">{occasionName(idea.ask.occasion)}</p>}
      <h3 className="mt-4 text-xl leading-snug font-semibold">{idea.name}</h3>
      <p className="mt-1">{idea.why}</p>
      <p className="mt-2 text-sm">{idea.garments.map((g) => g.name).join(", ")}</p>
      {error && (
        <p role="alert" className="mt-2 font-semibold text-alert">
          {error}
        </p>
      )}
      <div className="mt-auto pt-4">
        {!hasPhoto ? (
          <Link href="/you" className={pill}>
            Add your photo to try it on
          </Link>
        ) : worn ? (
          <Link href={`/looks/${look.id}`} className={pill}>
            Open this look
          </Link>
        ) : (
          <button
            type="button"
            disabled={working}
            onClick={() => startTrying(async () => setError((await tryHere(ids))?.error ?? null))}
            className={pill}
          >
            {look?.state === "failed" ? "Try again" : "Try it on"}
          </button>
        )}
        <div className="flex flex-wrap gap-x-6">
          <button
            type="button"
            aria-pressed={idea.saved}
            disabled={keeping}
            onClick={() => startKeeping(() => (onSave ? onSave() : keepIdea(idea.id, !idea.saved)))}
            className={quietButton}
          >
            {idea.saved ? "Saved" : "Save for later"}
          </button>
          <Link href={`/?wear=${ids.join()}`} className={`${quietButton} inline-flex items-center`}>
            Change it
          </Link>
          <WearButton garmentIds={ids} lookId={look?.id ?? null} />
          {onNo && (
            <button type="button" disabled={keeping} onClick={() => startKeeping(onNo)} className={quietButton}>
              Not for me
            </button>
          )}
          {stickers.length > 0 && (
            <button type="button" onClick={() => setStickerOpen(true)} className={quietButton}>
              Sticker
            </button>
          )}
        </div>
      </div>
      {stickerOpen && (
        <Dialog label={`Sticker of ${idea.name}`} onClose={() => setStickerOpen(false)}>
          <Sticker name={idea.name} choices={stickers} />
        </Dialog>
      )}
    </article>
  );
}

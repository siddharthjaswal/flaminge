"use client";

import { createContext, use, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { preload } from "react-dom";
import { makeViews } from "@/app/actions";
import { alertBox, quietButton } from "@/components/button";
import { Hanger } from "@/components/hanger";
import { LookPicture } from "@/components/look-link";
import { Photo } from "@/components/photo";
import { BackdropSwitch, Scene } from "@/components/scene";
import type { LookViews } from "@/lib/closet";
import { VIEWS, type ViewKind } from "@/lib/views";

/** Which picture of the look is showing. Null is the look itself. The sticker follows it. */
const Showing = createContext<{ viewId: string | null; show: (viewId: string | null) => void }>({
  viewId: null,
  show: () => {},
});
export const useShowing = () => use(Showing);

/** `start` is the view they tapped on the Looks page. One that isn't there shows the look itself. */
export function ShowingProvider({ start = null, children }: { start?: string | null; children: ReactNode }) {
  const [viewId, show] = useState(start);
  return <Showing value={{ viewId, show }}>{children}</Showing>;
}

const ASK: Record<ViewKind, string> = { turn: "See it all round", poses: "Try some poses", stickers: "Make stickers" };
const MAKING: Record<ViewKind, string> = { turn: "Walking around you", poses: "Striking poses", stickers: "Pulling faces" };
const SWIPE_PX = 40;

type Props = { lookId: string; name: string; front: { imageUrl: string; thumbUrl: string | null }; views: LookViews[] };

/** The look on its backdrop, with every other view of it underneath. Swiping goes to the next one. */
export function LookStage({ lookId, name, front, views }: Props) {
  const { viewId, show } = useShowing();
  /** Not the picture the page opened with: that one has just grown into place. */
  const [first] = useState(viewId);
  const touched = viewId !== first;
  const [error, setError] = useState<string | null>(null);
  const [asking, startAsking] = useTransition();
  const swipeFrom = useRef<number | null>(null);

  const pictures: { id: string | null; name: string; kind?: ViewKind; imageUrl: string; thumbUrl: string }[] = [
    { id: null, name: "Front", imageUrl: front.imageUrl, thumbUrl: front.thumbUrl ?? front.imageUrl },
    ...views.flatMap((v) => v.pictures.map((p) => ({ ...p, kind: v.kind }))),
  ];
  const at = Math.max(0, pictures.findIndex((p) => p.id === viewId));
  const current = pictures[at];
  // So the next one is there the moment it's tapped.
  for (const picture of pictures) preload(picture.imageUrl, { as: "image" });

  // Swiping can pick one that's out of sight.
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = strip.current;
    const picked = row?.querySelector("input:checked")?.parentElement;
    if (row && picked) row.scrollTo({ left: picked.offsetLeft - (row.clientWidth - picked.clientWidth) / 2 });
  }, [at]);

  const make = (kind: ViewKind) =>
    startAsking(async () => setError((await makeViews(lookId, kind))?.error ?? null));

  const working = views.filter((v) => v.state === "working");
  const unmade = views.filter((v) => !v.pictures.length && v.canMake);
  const failed = views.some((v) => v.state === "failed");
  const redo = views.find((v) => v.kind === current.kind && v.canMake);

  return (
    <div className="min-w-0">
      <div
        className="touch-pan-y"
        onTouchStart={(e) => {
          swipeFrom.current = e.touches.length === 1 ? e.touches[0].clientX : null;
        }}
        onTouchEnd={(e) => {
          if (swipeFrom.current === null || pictures.length < 2) return;
          const moved = e.changedTouches[0].clientX - swipeFrom.current;
          if (Math.abs(moved) < SWIPE_PX) return;
          show(pictures[(at + (moved < 0 ? 1 : -1) + pictures.length) % pictures.length].id);
        }}
      >
        <LookPicture id={lookId}>
        <Scene
          lively={touched}
          src={current.imageUrl}
          alt={`You wearing ${name}${current.id ? `, ${current.name.toLowerCase()}` : ""}`}
          isCutout
          className={`${pictures.length > 1 || working.length ? "h-[54dvh] lg:h-[calc(100dvh-20rem)]" : "h-[58dvh] lg:h-[calc(100dvh-17rem)]"} w-full lg:min-h-100`}
        />
        </LookPicture>
      </div>

      {(pictures.length > 1 || working.length > 0) && (
        <fieldset className="mt-3 min-w-0">
          <legend className="sr-only">View</legend>
          <div ref={strip} className="relative flex gap-1.5 overflow-x-auto pb-1">
            {pictures.map((picture) => (
              <label
                key={picture.id ?? "front"}
                title={picture.name}
                className="shrink-0 cursor-pointer rounded-small bg-panel p-1 has-checked:bg-pick has-focus-visible:outline-3 has-focus-visible:-outline-offset-3"
              >
                <input
                  type="radio"
                  name="view"
                  className="sr-only"
                  checked={picture === current}
                  onChange={() => show(picture.id)}
                />
                <Photo src={picture.thumbUrl} alt={picture.name} className="h-19 w-12 object-contain object-bottom" />
              </label>
            ))}
            {working.map((v) => (
              <span key={v.kind} className="flex h-21 min-w-52 items-center gap-2 bg-panel px-3 text-sm">
                <span aria-hidden className="flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <Hanger key={i} className="wave w-7 shrink-0" />
                  ))}
                </span>
                {MAKING[v.kind]}
              </span>
            ))}
          </div>
        </fieldset>
      )}

      {pictures.length > 1 && (
        <p className="mt-1 flex min-h-11 flex-wrap items-center gap-x-4">
          <span className="font-semibold">{current.name}</span>
          {current.kind === "stickers" && <span>Tap Share this look to send it.</span>}
          {current.kind === "turn" && <span>AI guesses what it can&rsquo;t see, like the back.</span>}
          {redo && !asking && (
            <button type="button" onClick={() => make(redo.kind)} className={quietButton}>
              Make these again
            </button>
          )}
        </p>
      )}

      {unmade.length > 0 && (
        <div className="mt-3">
          <div className="flex flex-wrap gap-2.5">
            {unmade.map((v) => (
              <button
                key={v.kind}
                type="button"
                disabled={asking}
                onClick={() => make(v.kind)}
                className="min-h-12 flex-auto rounded-pill border border-ink px-3 font-semibold disabled:opacity-60"
              >
                {ASK[v.kind]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm">
            {unmade.length === 1 ? "Makes" : "Each makes"} {VIEWS.turn.names.length} pictures of you and uses one of your AI pictures.
          </p>
        </div>
      )}
      <p role="alert" className={error || failed ? `mt-3 ${alertBox}` : ""}>
        {error ?? (failed ? "Some views didn't work. That picture was given back." : null)}
      </p>
      <BackdropSwitch className="mt-3" />
    </div>
  );
}

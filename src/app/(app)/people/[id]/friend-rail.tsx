"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { askToBorrow, tryFriendsPiece } from "@/app/actions";
import { alertBox, primaryButton, quietButton } from "@/components/button";
import { Cloth } from "@/components/cloth";
import { field } from "@/components/detail-fields";
import { Dialog } from "@/components/dialog";
import { Busy } from "@/components/loaders";
import { Photo } from "@/components/photo";
import { useToday } from "@/components/use-today";
import { onShelf } from "@/lib/categories";
import type { Garment, Whereabouts } from "@/lib/closet";

type Piece = Garment & { whereabouts: Whereabouts };
type Props = { friend: { id: string; name: string }; label: string; pieces: Piece[]; /** They have a photo to try things on. */ hasPhoto: boolean };
const TAG: Record<Whereabouts, string | null> = { home: null, asked: "Asked", "with-me": "With you", out: "Lent out" };

/** A friend's rail. Tap a piece to see it on you, or to ask for it. */
export function FriendRail({ friend, label, pieces, hasPhoto }: Props) {
  const [openId, open] = useState<string | null>(null);
  const shelf = onShelf(pieces[0].category);
  const piece = pieces.find((p) => p.id === openId);
  return (
    <section aria-label={label} className="rails">
      <h2 className="px-5 text-lg font-semibold lg:px-0">{label}</h2>
      <div className="relative mt-1">
        <div aria-hidden className={`absolute inset-x-0 h-1 bg-rail ${shelf ? "top-[calc(0.5rem+var(--shoe))]" : "top-3"}`} />
        <ul className="relative flex items-start overflow-x-auto px-3 pt-2 pb-3 lg:px-0">
          {pieces.map((g, i) => (
            <li key={g.id} className="w-(--slot) shrink-0 px-2 text-center text-sm">
              <button type="button" onClick={() => open(g.id)} className="block w-full">
                <Cloth garment={{ ...g, tag: TAG[g.whereabouts] }} onRail eager={i < 8} />
                <span className="mt-3 block truncate font-semibold">{g.name}</span>
                {g.note && <span className="block truncate">{g.note}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {piece && (
        <Dialog label={piece.name} onClose={() => open(null)}>
          <PieceSheet {...{ friend, piece, hasPhoto }} />
        </Dialog>
      )}
    </section>
  );
}

function PieceSheet({ friend, piece, hasPhoto }: Pick<Props, "friend" | "hasPhoto"> & { piece: Piece }) {
  const today = useToday();
  const [until, setUntil] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [trying, startTrying] = useTransition();
  const [asking, startAsking] = useTransition();
  const { whereabouts } = piece;
  return (
    <div>
      <Photo src={piece.imageUrl} alt="" className={`aspect-square w-full bg-panel ${piece.isCutout ? "object-contain p-4" : "object-cover"}`} />
      <h3 className="mt-4 text-2xl leading-snug font-semibold">{piece.name}</h3>
      {piece.note && <p>{piece.note}</p>}

      {!piece.isCutout ? (
        <p className="mt-4">You can try this on once {friend.name} has had it cut out from its photo.</p>
      ) : (
        <>
          {hasPhoto && (
            <button
              type="button"
              disabled={trying}
              onClick={() => startTrying(async () => setError((await tryFriendsPiece(friend.id, piece.id))?.error ?? null))}
              className={`${primaryButton} mt-5`}
            >
              {trying ? <Busy>Bringing it over</Busy> : "Style it with my clothes"}
            </button>
          )}
          {whereabouts === "home" && (
            <form
              className="mt-7 border-t border-line pt-5"
              onSubmit={(e) => {
                e.preventDefault();
                startAsking(async () => setError((await askToBorrow(friend.id, piece.id, until || null))?.error ?? null));
              }}
            >
              <label className="block">
                <span className="mb-2 block font-semibold">Back by, if you know</span>
                <input type="date" min={today ?? undefined} value={until} onChange={(e) => setUntil(e.target.value)} className={field} />
              </label>
              <button
                disabled={asking}
                className="mt-3 min-h-12 w-full rounded-pill border-2 border-ink px-5 font-semibold disabled:opacity-60"
              >
                {asking ? <Busy>Asking</Busy> : `Ask ${friend.name} to lend it`}
              </button>
            </form>
          )}
          {whereabouts === "out" && <p className="mt-5">Someone else has it at the moment.</p>}
          {(whereabouts === "asked" || whereabouts === "with-me") && (
            <p className="mt-5" role="status">
              {whereabouts === "asked" ? `You’ve asked. ${friend.name} will see it next time they open Flamingle.` : "It’s with you."}{" "}
              <Link href="/borrowing" className={quietButton}>
                See what you&rsquo;ve borrowed
              </Link>
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className={`mt-4 ${alertBox}`}>
          {error}
        </p>
      )}
    </div>
  );
}

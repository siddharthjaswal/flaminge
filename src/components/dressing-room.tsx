"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { createLook, cutOutEverything } from "@/app/actions";
import { lastWorn, type Entry } from "@/lib/style/diary";
import { canLay } from "@/lib/style/dress";
import { topPicks } from "@/lib/style/picks";
import type { StylePiece } from "@/lib/style/score";
import { learn, type Opinions } from "@/lib/style/taste";
import { useWeather } from "@/lib/weather";
import { useToday } from "./use-today";
import { guessType } from "@/lib/clothing-types";
import { setQuickPreview, useQuickPreview } from "@/lib/quick-preview";
import { CATEGORIES, type Category } from "@/lib/categories";
import type { Body, Garment, Wish } from "@/lib/closet";
import { coversYou, toggle } from "@/lib/outfit";
import { alertBox, primaryButton, quietButton } from "./button";
import { Extras } from "./extras";
import { Hanger } from "./hanger";
import { KeepChecking } from "./keep-checking";
import { recallOutfit, rememberOutfit, type Picks, type Style } from "./last-outfit";
import { PieceRow } from "./piece-row";
import { Rail } from "./rail";
import { Backdrop, BackdropSwitch, Scene } from "./scene";
import { Segmented } from "./segmented";
import { Busy, Working } from "@/components/loaders";

/** An outfit that has already been tried on. */
export type Worn = { garmentIds: string[]; imageUrl: string; isCutout: boolean };
type Props = {
  garments: Garment[];
  body: Body | null;
  worn: Worn[];
  /** A piece from the wishlist, being styled with what they own. */
  trying: Wish | null;
  /** Pieces to start with, instead of the first on each rail. */
  start: Garment[];
  /** How many pictures still have their old background and could be cut out. */
  uncut: number;
  /** What the style engine can pick from, and when each was last worn. */
  pieces: StylePiece[];
  diary: Entry[];
  opinions: Opinions;
  /** AI pictures this person can still have, or null when there's no limit. */
  left: number | null;
};

export function DressingRoom({ garments, body, worn, trying, start, uncut, pieces, diary, opinions, left }: Props) {
  const of = (category: Category) => garments.filter((g) => g.category === category);
  const hasSeparates = of("top").length + of("bottom").length > 0;
  const hasOnePieces = of("one_piece").length > 0;

  const closet = garments.map((g) => g.id).join();
  const [remembered] = useState(() => (start.length ? null : recallOutfit(closet)));
  const [style, setStyle] = useState<Style>(
    remembered?.style ??
      ([trying, ...start].some((g) => g?.category === "one_piece") || (!hasSeparates && hasOnePieces)
        ? "one_piece"
        : "separates"),
  );
  const [picks, setPicks] = useState<Picks>(
    remembered?.picks ?? {
      top: of("top")[0]?.id,
      bottom: of("bottom")[0]?.id,
      one_piece: of("one_piece")[0]?.id,
      ...(trying && { [trying.category]: trying.id }),
      ...Object.fromEntries(start.map((g) => [g.category, g.id])),
    },
  );
  const [extras, setExtras] = useState<string[]>(
    remembered?.extras ?? [trying, ...start].flatMap((g) => (g?.category === "accessory" ? g.id : [])),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const today = useToday();
  const weather = useWeather();
  const [shown, setShown] = useState<string[][]>([]);
  /** Puts together the next good outfit. Starts over once they've all had a turn. */
  function dressMe() {
    const context = { occasion: "everyday", weather, wornDaysAgo: today ? lastWorn(diary, today) : {}, taste: learn(pieces, opinions) } as const;
    const next = (skip: string[][]) => topPicks(pieces, context, 1, skip, trying?.id)[0]?.ids;
    const fresh = next(shown);
    const ids = fresh ?? next([]);
    if (!ids) return;
    setShown(fresh ? [...shown, ids] : [ids]);
    const chosen = garments.filter((g) => ids.includes(g.id));
    setStyle(chosen.some((g) => g.category === "one_piece") ? "one_piece" : "separates");
    setPicks((before) => ({ ...before, outerwear: null, shoes: null, ...Object.fromEntries(chosen.map((g) => [g.category, g.id])) }));
    setExtras(chosen.flatMap((g) => (g.category === "accessory" ? g.id : [])));
  }
  const canDress = coversYou(pieces.map((p) => p.category));

  const order: Category[] =
    style === "separates" ? ["top", "bottom", "outerwear", "shoes"] : ["one_piece", "outerwear", "shoes"];
  const kinds = order.map((value) => CATEGORIES.find((c) => c.value === value)!);
  const rails = kinds.filter((c) => of(c.value).length);
  const accessories = CATEGORIES.find((c) => c.value === "accessory")!;
  const missing = [...kinds, accessories].filter((c) => !of(c.value).length);
  const chosen = [
    ...rails.flatMap(({ value }) => garments.filter((g) => g.id === picks[value])),
    ...garments.filter((g) => extras.includes(g.id)),
  ];
  const look = worn.find((w) => w.garmentIds.length === chosen.length && chosen.every((g) => w.garmentIds.includes(g.id)));
  const making = body?.cutout === "working" || garments.some((g) => g.cutout === "working");

  function tryOn() {
    rememberOutfit({ closet, style, picks, extras });
    startTransition(async () => {
      const result = await createLook(chosen.map((g) => g.id));
      setError(result?.error ?? null);
    });
  }

  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 content-start lg:grid-cols-[minmax(20rem,25rem)_minmax(0,1fr)] lg:gap-x-14 lg:px-8 lg:pt-6">
      <h1 className="sr-only">Your closet</h1>
      {making && <KeepChecking />}

      <div className="mt-4 lg:sticky lg:top-6 lg:mt-0 lg:self-start">
        <Mirror body={body} look={look} wearing={chosen} dressMe={canDress ? dressMe : undefined} />
        <BackdropSwitch className="mt-3 hidden lg:flex" />
        <div className="mt-4 hidden lg:block">
          <TryOn {...{ left, body, look, chosen, pending, error, tryOn }} />
        </div>
      </div>

      <div className="min-w-0">
        {trying && (
          <p className="mx-5 mt-4 flex items-center justify-between gap-6 bg-panel px-4 py-1 lg:mx-0 lg:mt-0 lg:mb-6">
            <span className="min-w-0 truncate">
              Styling <strong className="font-semibold">{trying.name}</strong>
            </span>
            <Link
              href={trying.owner ? `/people/${trying.owner.id}` : "/wishlist"}
              className={`${quietButton} inline-flex shrink-0 items-center`}
            >
              Back to {trying.owner ? `${trying.owner.name}’s closet` : "wishlist"}
            </Link>
          </p>
        )}
        {uncut > 0 && left !== 0 && <CutOutOffer count={uncut} />}
        {hasSeparates && hasOnePieces && (
          <Segmented
            legend="Outfit type"
            name="style"
            className="mx-auto mt-4 w-fit lg:mx-0 lg:mt-0 lg:mb-4"
            value={style}
            onChange={setStyle}
            options={[
              ["separates", "Top and bottom"],
              ["one_piece", "One-piece"],
            ]}
          />
        )}
        <div className="mt-4 flex flex-col gap-3 lg:mt-0 lg:gap-6">
          {rails.map(({ value, plural }) => (
            <Rail
              key={value}
              label={plural}
              garments={of(value)}
              emptyHanger={value === "outerwear" || value === "shoes" ? "first" : "last"}
              selected={picks[value] ?? null}
              onSelect={(id) => setPicks((p) => (p[value] === id ? p : { ...p, [value]: id }))}
            />
          ))}
          {of("accessory").length > 0 && (
            <Extras garments={of("accessory")} chosen={extras} onToggle={(id) => setExtras(toggle(garments, extras, id))} />
          )}
          {missing.length > 0 && <EmptyHangers kinds={missing} />}
        </div>
        {chosen.length > 0 && (
          <section className="mx-5 mt-8 mb-10 lg:mx-0">
            <h2 className="text-lg font-semibold">Your outfit</h2>
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {chosen.map((g) => (
                <li key={g.id}>
                  <PieceRow garment={g} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mb-14 bg-ground px-5 pt-3 pb-5 lg:hidden">
        <TryOn {...{ left, body, look, chosen, pending, error, tryOn }} />
      </div>
    </div>
  );
}

/** You, wearing the outfit: the finished look if there is one, or a quick preview that keeps up with the rails. */
type MirrorProps = { body: Body | null; look?: Worn; wearing: Garment[]; /** Left out when there isn't a whole outfit to be made. */ dressMe?: () => void };

function Mirror({ body, look, wearing, dressMe }: MirrorProps) {
  const [dressed, setDressed] = useState(false);
  const preview = useQuickPreview();
  const wide = "w-full lg:h-[min(36rem,calc(100dvh-17.5rem))]";
  if (!body) {
    return (
      <div className={`relative isolate grid place-items-center overflow-hidden h-[26dvh] ${wide}`}>
        <Backdrop />
        <p className="relative max-w-64 bg-ground px-5 py-3 text-center text-balance">
          You go here, wearing whatever you pick.
        </p>
      </div>
    );
  }
  const size = `h-[42dvh] ${wide}`;
  const shown = look ?? body;
  return (
    <div className="relative">
      <Scene
        src={shown.imageUrl}
        alt={look ? "You in this outfit" : "You"}
        isCutout={shown.isCutout}
        className={size}
        wearing={look || !preview ? undefined : wearing}
        onDressed={setDressed}
      />
      {dressMe && (
        <button
          type="button"
          onClick={dressMe}
          className="absolute bottom-3 left-3 flex min-h-11 items-center gap-2 rounded-pill bg-ground px-4 font-semibold"
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h3.5c5 0 5 10 10 10H20M4 17h3.5c1.6 0 2.7-1 3.5-2.3M13.5 9.3C14.3 8 15.5 7 17.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5" />
          </svg>
          Dress me
        </button>
      )}
      {!look && preview && shown.isCutout && !canLay(wearing.map((g) => ({ category: g.category, type: g.type ?? guessType(g.name)?.id ?? null }))) && (
        <p className="absolute top-3 right-3 rounded-pill bg-ground px-3 py-1 text-sm">Try it on to see it draped</p>
      )}
      {!look && shown.isCutout && wearing.length > 0 && (dressed || !preview) && (
        <button
          type="button"
          aria-pressed={preview}
          onClick={() => setQuickPreview(!preview)}
          className="absolute top-1 right-1 min-h-11 px-2 text-sm"
        >
          <span className="flex items-center gap-1.5 rounded-pill bg-ground px-3 py-1">
            Quick preview
            <span aria-hidden className="font-semibold">
              {preview ? "on" : "off"}
            </span>
          </span>
        </button>
      )}
      {!look && body.cutout === "working" && (
        <Working>Cutting you out</Working>
      )}
    </div>
  );
}

/** Mentioned only when it's running out, so nobody is counting while they play. */
const FEW_LEFT = 5;

type TryOnProps = {
  left: number | null;
  body: Body | null;
  look?: Worn;
  chosen: Garment[];
  pending: boolean;
  error: string | null;
  tryOn: () => void;
};

function TryOn({ left, body, look, chosen, pending, error, tryOn }: TryOnProps) {
  return (
    <div className="mx-auto w-full max-w-md">
      <p role="alert" className={error ? `mb-2 ${alertBox}` : ""}>
        {error}
      </p>
      {body ? (
        <button type="button" onClick={tryOn} disabled={pending || !chosen.length} className={primaryButton}>
          {look ? "Open this look" : pending ? <Busy>Getting dressed</Busy> : "Try it on"}
        </button>
      ) : (
        <Link href="/you" className={primaryButton}>
          Add your photo to try these on
        </Link>
      )}
      {!error && left !== null && left <= FEW_LEFT && (
        <p className="mt-2 text-center text-sm">
          {left ? `${left} AI ${left === 1 ? "picture" : "pictures"} left` : "You've used all your AI pictures"}
        </p>
      )}
    </div>
  );
}

/** What this closet doesn't have yet, as empty hangers that lead to adding it. */
function EmptyHangers({ kinds }: { kinds: (typeof CATEGORIES)[number][] }) {
  return (
    <section aria-label="Add more" className="relative mt-3 pt-2">
      <div aria-hidden className="absolute inset-x-0 top-3 h-1 bg-rail" />
      <ul className="relative flex justify-center lg:justify-start">
        {kinds.map(({ value, plural }) => (
          <li key={value}>
            <Link href={`/add?kind=${value}`} className="block w-28 pb-2 text-center lg:w-42">
              <Hanger onRail clips={value === "bottom"} className="mx-auto w-20" />
              <span className="mt-2 block text-sm font-semibold underline decoration-1 underline-offset-4">
                Add {plural.toLowerCase()}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CutOutOffer({ count }: { count: number }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="mx-5 mt-4 bg-panel px-4 py-3 lg:mx-0 lg:mt-0 lg:mb-6">
      <p>
        {count === 1 ? "One photo still has its background." : `${count} photos still have their backgrounds.`} We can
        cut out the cloth and hang it up properly.
      </p>
      {error && (
        <p role="alert" className="mt-2 font-semibold text-alert">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => setError((await cutOutEverything())?.error ?? null))}
        className={quietButton}
      >
        {pending ? <Busy>Starting</Busy> : count === 1 ? "Cut it out" : "Cut them out"}
      </button>
    </div>
  );
}

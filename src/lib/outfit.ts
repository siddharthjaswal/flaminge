import type { Category } from "./categories";

/** More than this and the AI starts leaving things out. */
export const MOST_EXTRAS = 3;

/** Returns a message when the clothes can't be worn together, or null when they can. */
export function outfitProblem(categories: Category[]): string | null {
  const clothes = categories.filter((c) => c !== "accessory");
  if (!categories.length) return "Pick at least one thing to wear.";
  if (!clothes.length) return "Pick something to wear with it too.";
  if (categories.length - clothes.length > MOST_EXTRAS) return `Pick up to ${MOST_EXTRAS} accessories.`;
  if (new Set(clothes).size !== clothes.length) return "Pick only one of each kind.";
  if (categories.includes("one_piece") && (categories.includes("top") || categories.includes("bottom"))) {
    return "A one-piece replaces the top and bottom. Pick one or the other.";
  }
  return null;
}

/** Enough to leave the house in: a one-piece, or a top and a bottom. */
export const coversYou = (categories: Category[]) =>
  categories.includes("one_piece") || (categories.includes("top") && categories.includes("bottom"));

/** Picks or puts back one piece, taking off whatever can't be worn with it. */
export function toggle(owned: { id: string; category: Category }[], chosen: string[], id: string): string[] {
  if (chosen.includes(id)) return chosen.filter((c) => c !== id);
  const kindOf = (piece: string) => owned.find((g) => g.id === piece)!.category;
  const added = kindOf(id);
  if (added === "accessory") {
    // One too many puts back the first one picked.
    const extras = chosen.filter((c) => kindOf(c) === "accessory");
    const drop = extras.length >= MOST_EXTRAS ? extras[0] : null;
    return [...chosen.filter((c) => c !== drop), id];
  }
  const clashes = (other: Category) =>
    other === added ||
    (added === "one_piece" && (other === "top" || other === "bottom")) ||
    (other === "one_piece" && (added === "top" || added === "bottom"));
  return [...chosen.filter((c) => !clashes(kindOf(c))), id];
}

type Piece = { id: string; category: Category };
/** More than this at once is a lot of waiting and a lot of pictures. */
export const MOST_AT_ONCE = 4;

/**
 * Every outfit a pile of pieces makes. Two shirts and a pair of jeans are two outfits, since nobody wears
 * both shirts. Accessories go with all of them.
 */
export function outfitsFrom(pieces: Piece[]): string[][] {
  const of = (category: Category) => pieces.filter((p) => p.category === category).map((p) => p.id);
  const orNone = (ids: string[]) => (ids.length ? ids : [null]);
  const [tops, bottoms] = [of("top"), of("bottom")];
  const bases = [
    ...(tops.length || bottoms.length ? orNone(tops).flatMap((top) => orNone(bottoms).map((bottom) => [top, bottom])) : []),
    ...of("one_piece").map((id) => [id]),
  ];
  const extras = of("accessory");
  return (bases.length ? bases : [[]]).flatMap((base) =>
    orNone(of("outerwear")).flatMap((layer) =>
      orNone(of("shoes")).map((shoes) => [...base, layer, shoes, ...extras].filter((id) => id !== null)),
    ),
  );
}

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

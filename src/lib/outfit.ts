import type { Category } from "./categories";

/** Returns a message when the clothes can't be worn together, or null when they can. */
export function outfitProblem(categories: Category[]): string | null {
  if (!categories.length) return "Pick at least one thing to wear.";
  if (new Set(categories).size !== categories.length) return "Pick only one of each kind.";
  if (categories.includes("one_piece") && (categories.includes("top") || categories.includes("bottom"))) {
    return "A one-piece replaces the top and bottom. Pick one or the other.";
  }
  return null;
}

/** Enough to leave the house in: a one-piece, or a top and a bottom. */
export const coversYou = (categories: Category[]) =>
  categories.includes("one_piece") || (categories.includes("top") && categories.includes("bottom"));

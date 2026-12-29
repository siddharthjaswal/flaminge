import type { Category } from "@/lib/categories";

export type Style = "separates" | "one_piece";
export type Picks = Partial<Record<Category, string | null>>;
type Outfit = { closet: string; style: Style; picks: Picks; extras: string[] };

// Kept for this visit only. The closet page is rebuilt after each try-on, which clears its state.
let last: Outfit | null = null;

export function rememberOutfit(outfit: Outfit) {
  last = outfit;
}

/** Nothing is recalled once the closet has changed, so new clothes show up first. */
export function recallOutfit(closet: string) {
  return last?.closet === closet ? last : null;
}

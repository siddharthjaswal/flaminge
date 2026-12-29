import type { Category } from "./categories";

// Checked in this order, so "shirt dress" is a dress and "denim jacket" is a layer.
const WORDS: [Category, RegExp][] = [
  ["shoes", /\b(shoes?|sneakers?|trainers?|heels?|boots?|sandals?|loafers?|juttis?|mojaris?|kolhapuris?|flats)\b/i],
  ["one_piece", /\b(dress|gown|jumpsuit|playsuit|romper|sarees?|saris?|lehengas?|anarkali)\b/i],
  ["outerwear", /\b(jacket|coat|blazer|cardigan|hoodie|parka|shrug|bandhgala|gilet)\b/i],
  ["bottom", /\b(jeans|trousers?|pants|chinos|shorts|skirt|leggings|joggers|palazzos?|salwar|churidar|dhoti)\b/i],
  ["top", /\b(t-?shirts?|tees?|shirt|top|blouse|sweater|jumper|sweatshirt|polo|kurtas?|kurtis?|tank|vest)\b/i],
];

/** A first guess from a product name. The person can always change it. */
export function guessCategory(name: string): Category | null {
  return WORDS.find(([, words]) => words.test(name))?.[0] ?? null;
}

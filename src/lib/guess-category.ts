import type { Category } from "./categories.ts";
import { guessType } from "./clothing-types.ts";

/** A first guess from a product name. The person can always change it. */
export const guessCategory = (name: string): Category | null =>
  guessType(name)?.category ?? (/\btops?\b/i.test(name) ? "top" : /\bshoes?\b/i.test(name) ? "shoes" : null);

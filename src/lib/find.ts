import { CATEGORIES, type Category } from "./categories.ts";
import { typeOf, WORN_BY, type WornBy } from "./clothing-types.ts";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

type Findable = { name: string; note: string; category: Category; type?: string | null; wornBy?: WornBy | null };

/** True when every word typed starts a word somewhere in the piece's name, details or kind. */
export function matches(piece: Findable, typed: string) {
  const kind = CATEGORIES.find((c) => c.value === piece.category)!;
  const forWhom = WORN_BY.find(([id]) => id === piece.wornBy)?.[1] ?? "";
  const type = typeOf(piece.type)?.label ?? "";
  const words = plain(`${piece.name} ${piece.note} ${kind.label} ${kind.plural} ${type} ${forWhom}`).split(/[^\p{L}\p{N}]+/u);
  return plain(typed)
    .split(/[^\p{L}\p{N}]+/u)
    .every((want) => words.some((word) => word.startsWith(want)));
}

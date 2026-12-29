import { CATEGORIES, type Category } from "./categories.ts";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

/** True when every word typed starts a word somewhere in the piece's name, details or kind. */
export function matches(piece: { name: string; note: string; category: Category }, typed: string) {
  const kind = CATEGORIES.find((c) => c.value === piece.category)!;
  const words = plain(`${piece.name} ${piece.note} ${kind.label} ${kind.plural}`).split(/[^\p{L}\p{N}]+/u);
  return plain(typed)
    .split(/[^\p{L}\p{N}]+/u)
    .every((want) => words.some((word) => word.startsWith(want)));
}

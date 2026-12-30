import type { Category } from "../categories.ts";
import { familyOf, swatchesFromWords } from "./colour.ts";
import type { StylePiece } from "./score.ts";

/** Outfits someone showed they like, by wearing them again or giving them a heart, and ones they said no to. */
export type Opinions = { liked: string[][]; disliked: string[][] };
/** What those say about any two pieces worn together, ready to look up. */
export type Taste = { pairs: Map<string, number>; colours: Map<string, number> };

/** Neither is more than a nudge, except saying no to a pair: that one shouldn't come back. */
const NO = -1;
const YES = 0.05;
const MOST_BY_COLOUR = 0.08;

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const MAIN: Category[] = ["top", "bottom", "one_piece"];

/**
 * The two pieces that make an outfit what it is: the top and bottom, or a dress and its shoes. Saying no to a saree
 * with heels mustn't hide the saree with everything else.
 */
export function heart<T extends { category: Category }>(worn: T[]): T[] {
  const main = worn.filter((p) => MAIN.includes(p.category));
  if (main.length !== 1) return main;
  return [main[0], worn.find((p) => p.category === "shoes") ?? main[0]];
}

const colourOf = ({ swatches, colour, name }: StylePiece) => {
  const first = (swatches?.length ? swatches : swatchesFromWords(`${colour ?? ""} ${name}`))[0];
  return first ? familyOf(first.hex) : null;
};

/**
 * Learns from pairs of clothes, and more gently from the colours they were. `justNow` are turned down while someone
 * is looking: only those pairs go, so the rest of the page doesn't reshuffle.
 */
export function learn(pieces: StylePiece[], { liked, disliked }: Opinions, justNow: string[][] = []): Taste {
  const byId = new Map(pieces.map((p) => [p.id, p]));
  const taste: Taste = { pairs: new Map(), colours: new Map() };
  const note = (ids: string[], pair: number, colour: number) => {
    const [a, b] = heart(ids.flatMap((id) => byId.get(id) ?? []));
    if (!a || !b) return;
    const key = pairKey(a.id, b.id);
    // A no stands, whatever else was said.
    if (taste.pairs.get(key) !== NO) taste.pairs.set(key, pair);
    const [x, y] = [colourOf(a), colourOf(b)];
    if (a === b || !x || !y) return;
    const together = pairKey(x, y);
    const sum = (taste.colours.get(together) ?? 0) + colour;
    taste.colours.set(together, Math.max(-MOST_BY_COLOUR, Math.min(MOST_BY_COLOUR, sum)));
  };
  for (const ids of disliked) note(ids, NO, -0.02);
  for (const ids of liked) note(ids, YES, 0.015);
  for (const ids of justNow) note(ids, NO, 0);
  return taste;
}

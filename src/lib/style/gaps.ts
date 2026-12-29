import type { Category } from "../categories.ts";
import { guessType, TYPES } from "../clothing-types.ts";
import type { Occasion, Weather } from "../occasions.ts";
import { FAMILIES, harmony, isNeutral, toLch, type Family } from "./colour.ts";
import { scoreOutfit, style, type Styled, type StylePiece } from "./score.ts";

/** The versatile things shops always have, in the colours they come in. */
const SHELF: [type: string, colours: string][] = [
  ["t-shirt", "white black navy grey olive"], ["shirt", "white light-blue navy black sage"], ["polo", "navy white bottle"], ["kurta", "ivory navy mustard"],
  ["sweater", "grey navy cream burgundy"], ["blouse", "white black blush"], ["kurti", "ivory teal mustard"], ["long-sleeve-t-shirt", "white navy"],
  ["jeans", "indigo black light-blue"], ["trousers", "black navy beige grey"], ["chinos", "beige navy olive"], ["skirt", "black beige"], ["palazzos", "cream black"],
  ["churidar", "cream"], ["shorts", "beige navy"], ["dress", "black navy emerald"], ["blazer", "navy black beige"], ["denim-jacket", "denim"], ["overshirt", "olive navy"],
  ["trench-coat", "beige"], ["nehru-jacket", "navy"], ["sneakers", "white black"], ["loafers", "brown black"], ["formal-shoes", "brown black"], ["chelsea-boots", "brown black"],
  ["heels", "beige black"], ["flats", "beige black"], ["juttis", "tan"], ["watch", "brown"], ["belt", "brown black"],
];
/** One good piece in a colour they don't have, by type of closet. */
const TRY_IT_IN = { men: ["shirt", "polo"], women: ["blouse", "dress"], both: ["shirt", "t-shirt"] } as const;
const HUES: Partial<Record<Family, string>> = {
  red: "maroon", orange: "rust", yellow: "mustard", green: "olive", teal: "teal", blue: "blue", purple: "lavender", pink: "blush",
};

export type ShopsFor = "men" | "women" | "both";
export type Gap = {
  name: string;
  category: Category;
  why: string;
  /** Ids of pieces it would be worn with. */
  goesWith: string[];
};

const PLACES: [Occasion, Weather][] = [["everyday", "mild"], ["work", "mild"], ["date", "mild"], ["everyday", "cold"]];
const GOOD = 0.72;
const ADDS: Category[] = ["top", "bottom", "one_piece"];
const title = (words: string) => words.replace(/(^|[\s-])(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase());

/**
 * What to buy next, without any AI: puts each thing on a shop's shelf into this closet for a moment and
 * counts the good outfits that weren't possible before.
 */
export function gaps(pieces: StylePiece[], shopsFor: ShopsFor, howMany = 4): Gap[] {
  const owned = pieces.map(style);
  const candidates = SHELF.flatMap(([id, colours]) => {
    const type = TYPES.find((t) => t.id === id)!;
    if (type.only && shopsFor !== "both" && type.only !== shopsFor) return [];
    // Trying a men's closet with ballet flats helps nobody, even where shops sell them to everyone.
    if (shopsFor === "men" && ["kurti", "blouse"].includes(id)) return [];
    return colours.split(" ").map((colour) => fromShelf(type.label, type.category, id, colour.replace("-", " ")));
  }).filter((c) => !owned.some((o) => alike(o, c)));

  const found: { candidate: Styled; gain: number; withIds: string[] }[] = candidates.map((candidate) => {
    const good = outfitsWith(candidate, owned);
    return { candidate, gain: good.length, withIds: partners(good) };
  });

  const chosen: Gap[] = [];
  const kinds = new Map<Category, number>();
  const colours = new Set<Family>();
  // Someone with no shoes at all hears about shoes first, however many outfits a white shirt would make.
  const none = (["bottom", "top", "shoes"] as const).filter((c) => !owned.some((o) => o.piece.category === c) && !(c !== "shoes" && owned.some((o) => o.piece.category === "one_piece")));
  while (chosen.length < howMany - 1) {
    const next = found
      .filter((f) => f.gain > 0 || none.includes(f.candidate.piece.category as "top"))
      .map((f) => ({
        ...f,
        value:
          // Another shirt makes outfits that weren't there. A belt only adds to ones that were.
          Math.log2(1 + f.gain) * (ADDS.includes(f.candidate.piece.category) ? 1 : 0.72) * (none.includes(f.candidate.piece.category as "top") && !kinds.has(f.candidate.piece.category) ? 6 : 1) -
          1.6 * (kinds.get(f.candidate.piece.category) ?? 0) -
          (f.candidate.family && colours.has(f.candidate.family) ? 0.7 : 0),
      }))
      .filter((f) => !chosen.some((c) => c.name === f.candidate.piece.name))
      .sort((a, b) => b.value - a.value)[0];
    if (!next) break;
    const { piece, family } = next.candidate;
    chosen.push({ name: piece.name, category: piece.category, why: because(next.gain, none.includes(piece.category as "top") && !kinds.has(piece.category), piece.category), goesWith: next.withIds });
    kinds.set(piece.category, (kinds.get(piece.category) ?? 0) + 1);
    if (family) colours.add(family);
  }

  const fresh = newColour(owned, shopsFor);
  if (fresh && chosen.length) chosen.push(fresh);
  return chosen;
}

/** They have red and blue but no yellow: finds the missing colour that gets on best with what they own. */
export function newColour(owned: Styled[], shopsFor: ShopsFor): Gap | null {
  const have = new Set(owned.flatMap((o) => (o.family ? [o.family] : [])));
  const bold = [...have].filter((f) => !isNeutral(f));
  if (owned.length < 4) return null;
  let best: { gap: Gap; value: number } | null = null;
  for (const family of FAMILIES) {
    const colour = HUES[family];
    if (!colour || have.has(family)) continue;
    for (const id of TRY_IT_IN[shopsFor]) {
      const type = TYPES.find((t) => t.id === id)!;
      const candidate = fromShelf(type.label, type.category, id, colour);
      const good = outfitsWith(candidate, owned);
      const hex = candidate.swatches[0].hex;
      const liked = owned.reduce((sum, o) => sum + (o.swatches[0] ? harmony(hex, o.swatches[0].hex).score : 0), 0) / owned.length;
      const value = good.length * liked;
      if (!good.length || (best && best.value >= value)) continue;
      const known = bold.length ? `You have ${list(bold.slice(0, 3))} but no ${family}` : `Everything you own is a neutral, so ${family} would wake it up`;
      best = { value, gap: { name: candidate.piece.name, category: type.category, why: `${known}. It goes with ${count(partnersOf(good), "piece")} you own.`, goesWith: partners(good) } };
    }
  }
  return best?.gap ?? null;
}

const list = (words: string[]) => (words.length < 2 ? words.join() : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function because(gain: number, first: boolean, category: Category) {
  if (first) return { top: "You have nothing for the top half yet.", bottom: "You have nothing for the bottom half yet.", shoes: "You have no footwear yet, so every outfit ends at the ankles." }[category as "top"];
  if (category === "accessory") return `Finishes ${count(gain, "outfit")} you can already make.`;
  if (category === "outerwear") return `Goes over ${count(gain, "outfit")} you can already make.`;
  if (category === "shoes") return `Goes with ${count(gain, "outfit")} you can already make.`;
  return `Makes ${count(gain, "new outfit")} with what you own.`;
}

function fromShelf(label: string, category: Category, type: string, colour: string): Styled {
  const name = title(`${colour} ${label}`);
  return style({ id: `shelf ${name}`, name, category, type, colour, swatches: null });
}

/** The same kind of thing in about the same colour. */
const alike = (own: Styled, candidate: Styled) => {
  const sameKind = own.piece.type === candidate.piece.type || (own.piece.category === candidate.piece.category && own.piece.name.toLowerCase().includes(candidate.piece.type!.replaceAll("-", " ")));
  return sameKind && own.family === candidate.family;
};

/**
 * Something they own that's nearly the same: the same kind of thing in the same colour, and about as light. For a
 * second thought before buying it twice. Accessories are left out, since those are bought for how they differ.
 */
export function nearlyOwned(owned: StylePiece[], wish: StylePiece): StylePiece | null {
  if (wish.category === "accessory") return null;
  const kindOf = (p: StylePiece) => p.type ?? guessType(p.name)?.id ?? null;
  const wanted = style(wish);
  const kind = kindOf(wish);
  if (!kind || kind === "other" || !wanted.family || wanted.patterned) return null;
  const lightness = (o: Styled) => toLch(o.swatches[0].hex).l;
  const close = owned
    .filter((p) => p.id !== wish.id && p.category === wish.category && kindOf(p) === kind)
    .map(style)
    .filter((o) => !o.patterned && o.family === wanted.family)
    .map((o) => ({ o, off: Math.abs(lightness(o) - lightness(wanted)) }))
    .filter(({ off }) => off < 0.12)
    .sort((a, b) => a.off - b.off);
  return close[0]?.o.piece ?? null;
}

/** Every good outfit this one piece would be part of, for the places people go most. */
function outfitsWith(candidate: Styled, owned: Styled[]): Styled[][] {
  const of = (category: Category) => (candidate.piece.category === category ? [candidate] : owned.filter((o) => o.piece.category === category).slice(0, 25));
  const [tops, bottoms, ones] = [of("top"), of("bottom"), of("one_piece")];
  const bases = [...tops.flatMap((t) => bottoms.map((b) => [t, b])), ...ones.map((o) => [o])];
  const isPart = ADDS.includes(candidate.piece.category);
  const shoes = isPart ? of("shoes") : [];
  const outfits = bases.filter((base) => !isPart || base.includes(candidate)).map((base) => {
    if (!isPart) return [...base, candidate];
    if (!shoes.length) return base;
    return shoes.map((s) => [...base, s]).reduce((a, b) => (scoreOutfit(b, { occasion: "everyday", weather: "mild" }).score > scoreOutfit(a, { occasion: "everyday", weather: "mild" }).score ? b : a));
  });
  return outfits.filter((outfit) => PLACES.some(([occasion, weather]) => scoreOutfit(outfit, { occasion, weather }).score >= GOOD));
}

/** The pieces that turn up most often beside it, one of each kind first. */
function partners(outfits: Styled[][]) {
  const seen = new Map<Styled, number>();
  for (const outfit of outfits) for (const o of outfit) if (!o.piece.id.startsWith("shelf ")) seen.set(o, (seen.get(o) ?? 0) + 1);
  const ranked = [...seen].sort((a, b) => b[1] - a[1]).map(([o]) => o);
  const varied = ranked.filter((o, i) => ranked.findIndex((r) => r.piece.category === o.piece.category) === i);
  return [...varied, ...ranked.filter((o) => !varied.includes(o))].slice(0, 3).map((o) => o.piece.id);
}
const partnersOf = (outfits: Styled[][]) => new Set(outfits.flat().filter((o) => !o.piece.id.startsWith("shelf "))).size;

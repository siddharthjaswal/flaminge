import type { Category } from "../categories.ts";
import { OCCASIONS, type Occasion } from "../occasions.ts";
import type { Taste } from "./taste.ts";
import { scoreOutfit, style, type Context, type Styled, type StylePiece } from "./score.ts";

export type Pick = { ids: string[]; score: number; title: string; why: string };

/** Below this it isn't a suggestion, it's an accident. */
const GOOD = 0.5;
/** Enough to find the good ones in any closet, and still quick on an old phone. */
const MOST_BASES = 1500;

/**
 * The best outfits in a closet for an occasion, without any AI. Tries every top with every bottom, keeps the
 * good ones, finishes them with a layer, shoes and an accessory if that helps, then spreads the answers out
 * so they aren't five versions of the same shirt. With `must`, only outfits with that piece in them.
 */
export function topPicks(pieces: StylePiece[], context: Context, howMany = 6, skip: string[][] = [], must?: string): Pick[] {
  return choose(rank(pieces, context, must), howMany, skip);
}

export type Ranked = { base: Styled[]; outfit: Styled[]; score: number; title: string; why: string }[];

/** The slow half: every combination, best first. Worth keeping when asking the same thing again. */
export function rank(pieces: StylePiece[], context: Context, must?: string): Ranked {
  const wanted = pieces.find((p) => p.id === must);
  const styled = (wanted ? besides(pieces, wanted) : pieces).map(style);
  const of = (category: Category) => styled.filter((s) => s.piece.category === category);
  const [tops, bottoms, layers, shoes, extras] = [of("top"), of("bottom"), of("outerwear"), of("shoes"), of("accessory")];
  const bases = [...tops.flatMap((top) => bottoms.map((bottom) => [top, bottom])), ...of("one_piece").map((one) => [one])];
  const rate = (outfit: Styled[]) => scoreOutfit(outfit, context).score;

  return (bases.length > MOST_BASES ? sample(bases, MOST_BASES) : bases)
    .map((base) => ({ base, score: rate(base) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 60)
    .map(({ base }) => {
      // Each addition has to earn its place, except shoes: nobody goes out without.
      let outfit = base;
      if (shoes.length) outfit = best(shoes.map((s) => [...outfit, s]), rate);
      if (layers.length && (context.weather !== "hot" || wanted?.category === "outerwear")) {
        const layered = best(layers.map((l) => [...outfit, l]), rate);
        if (wanted?.category === "outerwear" || rate(layered) > rate(outfit) + (context.weather === "cold" ? 0 : 0.03)) outfit = layered;
      }
      if (extras.length) {
        const finished = best(extras.map((e) => [...outfit, e]), (o) => accessoryFit(o, context));
        if (wanted?.category === "accessory" || accessoryFit(finished, context) > 0.62) outfit = finished;
      }
      return { base, outfit, ...scoreOutfit(outfit, context) };
    })
    .sort((a, b) => b.score - a.score);
}

/** The quick half: spreads them out, leaving out what has been shown. */
export function choose(ranked: Ranked, howMany: number, skip: string[][] = []): Pick[] {
  const picks: Pick[] = [];
  const used = new Map<string, number>();
  const already = skip.map(key);
  while (picks.length < howMany) {
    let found: Ranked[number] | null = null;
    let foundScore = GOOD;
    for (const candidate of ranked) {
      const ids = candidate.outfit.map((o) => o.piece.id);
      if (already.includes(key(ids)) || picks.some((p) => key(p.ids) === key(ids))) continue;
      // Seeing the same main piece again costs more each time. Shoes may repeat: most people own few.
      const repeats = candidate.base.reduce((sum, o) => sum + (used.get(o.piece.id) ?? 0), 0);
      const score = candidate.score - 0.09 * repeats;
      if (score > foundScore) [found, foundScore] = [candidate, score];
    }
    if (!found) break;
    picks.push({ ids: found.outfit.map((o) => o.piece.id), score: found.score, title: found.title, why: found.why });
    for (const o of found.base) used.set(o.piece.id, (used.get(o.piece.id) ?? 0) + 1);
  }
  return picks;
}

/** Everything that could be worn with a piece: nothing else of its kind, and no top or bottom with a dress. */
function besides(pieces: StylePiece[], wanted: StylePiece) {
  const clash: Partial<Record<Category, Category[]>> = { top: ["one_piece"], bottom: ["one_piece"], one_piece: ["top", "bottom"] };
  return pieces.filter((p) => p.id === wanted.id || (p.category !== wanted.category && !clash[wanted.category]?.includes(p.category)));
}

export type Way = Pick & { occasion: Occasion };
/** Different ways to wear one piece, each for the occasion it suits best. */
export function waysToWear(pieces: StylePiece[], id: string, howMany = 3, taste?: Taste): Way[] {
  const all = OCCASIONS.flatMap(([occasion]) =>
    topPicks(pieces, { occasion, weather: "mild", taste }, 3, [], id).map((pick) => ({ ...pick, occasion })),
  ).sort((a, b) => b.score - a.score);
  const ways: Way[] = [];
  // First one for each occasion, then whatever else is good.
  for (const fresh of [true, false])
    for (const way of all) {
      if (ways.length >= howMany) return ways;
      if (ways.some((w) => key(w.ids) === key(way.ids) || (fresh && w.occasion === way.occasion))) continue;
      ways.push(way);
    }
  return ways;
}

/** Good enough that they'd really wear it. */
const WEARABLE = 0.66;
/** How many of their clothes something would go with, to know before buying it. */
export function goesWith(pieces: StylePiece[], piece: StylePiece): number {
  const it = style(piece);
  const partners: Partial<Record<Category, Category[]>> = {
    top: ["bottom"],
    bottom: ["top"],
    one_piece: ["outerwear", "shoes"],
    outerwear: ["top", "one_piece"],
    shoes: ["bottom", "one_piece"],
  };
  return besides(pieces, piece).filter(
    (p) =>
      partners[piece.category]?.includes(p.category) &&
      OCCASIONS.some(([occasion]) => scoreOutfit([style(p), it], { occasion, weather: "mild" }).score >= WEARABLE),
  ).length;
}

const key = (ids: string[]) => [...ids].sort().join();
function best<T>(options: T[], rate: (option: T) => number) {
  let [winner, most] = [options[0], rate(options[0])];
  for (const option of options.slice(1)) {
    const score = rate(option);
    if (score > most) [winner, most] = [option, score];
  }
  return winner;
}

/** Whether the last piece, an accessory, is as dressy as the rest and suits the place. */
function accessoryFit(outfit: Styled[], context: Context) {
  const extra = outfit[outfit.length - 1];
  const rest = outfit.slice(0, -1);
  const mean = rest.reduce((sum, o) => sum + o.traits.dressy, 0) / rest.length;
  const alike = 1 - Math.abs(extra.traits.dressy - mean) / 2.2;
  const shaded = extra.piece.type === "sunglasses" && (context.weather === "cold" || ["work", "wedding", "party", "date"].includes(context.occasion)) ? 0.4 : 0;
  const cosy = extra.traits.warm > 1.5 && context.weather !== "cold" ? 0.5 : 0;
  return alike - shaded - cosy;
}

/** Evenly spread, always the same ones, so the picks don't change while someone is looking. */
function sample<T>(list: T[], n: number) {
  const step = list.length / n;
  return Array.from({ length: n }, (_, i) => list[Math.floor(i * step)]);
}

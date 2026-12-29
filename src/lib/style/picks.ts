import type { Category } from "../categories.ts";
import { scoreOutfit, style, type Context, type Styled, type StylePiece } from "./score.ts";

export type Pick = { ids: string[]; score: number; title: string; why: string };

/** Below this it isn't a suggestion, it's an accident. */
const GOOD = 0.5;
/** Enough to find the good ones in any closet, and still quick on an old phone. */
const MOST_BASES = 1500;

/**
 * The best outfits in a closet for an occasion, without any AI. Tries every top with every bottom, keeps the
 * good ones, finishes them with a layer, shoes and an accessory if that helps, then spreads the answers out
 * so they aren't five versions of the same shirt.
 */
export function topPicks(pieces: StylePiece[], context: Context, howMany = 6, skip: string[][] = []): Pick[] {
  const styled = pieces.map(style);
  const of = (category: Category) => styled.filter((s) => s.piece.category === category);
  const [tops, bottoms, layers, shoes, extras] = [of("top"), of("bottom"), of("outerwear"), of("shoes"), of("accessory")];
  const bases = [...tops.flatMap((top) => bottoms.map((bottom) => [top, bottom])), ...of("one_piece").map((one) => [one])];
  const rate = (outfit: Styled[]) => scoreOutfit(outfit, context).score;

  const ranked = (bases.length > MOST_BASES ? sample(bases, MOST_BASES) : bases)
    .map((base) => ({ base, score: rate(base) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 60)
    .map(({ base }) => {
      // Each addition has to earn its place, except shoes: nobody goes out without.
      let outfit = base;
      if (shoes.length) outfit = best(shoes.map((s) => [...outfit, s]), rate);
      if (layers.length && context.weather !== "hot") {
        const layered = best(layers.map((l) => [...outfit, l]), rate);
        if (rate(layered) > rate(outfit) + (context.weather === "cold" ? 0 : 0.03)) outfit = layered;
      }
      if (extras.length) {
        const finished = best(extras.map((e) => [...outfit, e]), (o) => accessoryFit(o, context));
        if (accessoryFit(finished, context) > 0.62) outfit = finished;
      }
      return { base, outfit, ...scoreOutfit(outfit, context) };
    })
    .sort((a, b) => b.score - a.score);

  const picks: Pick[] = [];
  const used = new Map<string, number>();
  const already = skip.map(key);
  while (picks.length < howMany) {
    let found: (typeof ranked)[number] | null = null;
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

const key = (ids: string[]) => [...ids].sort().join();
const best = <T,>(options: T[], rate: (option: T) => number) =>
  options.reduce((winner, option) => (rate(option) > rate(winner) ? option : winner));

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

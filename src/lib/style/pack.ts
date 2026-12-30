import type { Category } from "../categories.ts";
import type { Occasion, Weather } from "../occasions.ts";
import { coversYou } from "../outfit.ts";
import { choose, rank, type Pick } from "./picks.ts";
import { scoreOutfit, style, type StylePiece } from "./score.ts";
import type { Taste } from "./taste.ts";

export type Trip = { weather: Weather; taste?: Taste; /** How many outfits for each occasion. */ outfits: Partial<Record<Occasion, number>> };
export type Packed = { outfits: (Pick & { occasion: Occasion })[]; pieceIds: string[] };

/**
 * Fills a small suitcase. Every new piece takes up room, so an outfit made of things already packed beats a
 * slightly better one that isn't. Shoes take the most room of all.
 */
export function packFor(pieces: StylePiece[], trip: Trip): Packed {
  const byId = new Map(pieces.map((p) => [p.id, p]));
  const packed = new Set<string>();
  const outfits: Packed["outfits"] = [];
  // The dressiest first: everything else can be built around what those need.
  const order: Occasion[] = ["wedding", "festival", "party", "work", "date", "everyday", "travel"];
  for (const occasion of order) {
    const many = trip.outfits[occasion] ?? 0;
    const ranked = many ? rank(pieces, { occasion, weather: trip.weather, taste: trip.taste }) : [];
    for (let n = 0; n < many; n++) {
      const options = choose(ranked, 40, outfits.map((o) => o.ids));
      const room = (pick: Pick) =>
        pick.ids.reduce((sum, id) => {
          if (packed.has(id)) return sum + (outfits.filter((o) => o.ids.includes(id)).length > 2 ? 0.05 : 0);
          return sum + ({ shoes: 0.16, outerwear: 0.12, accessory: 0.02 }[byId.get(id)!.category as "shoes"] ?? 0.07);
        }, 0);
      const best = options.sort((a, b) => b.score - room(b) - (a.score - room(a)))[0];
      if (!best) break;
      outfits.push({ ...best, occasion });
      best.ids.forEach((id) => packed.add(id));
    }
  }
  return { outfits, pieceIds: [...packed] };
}

export type PackingLook = { ids: string[]; /** Null when there's nothing to go under it, or over it. */ occasion: Occasion | null };

/** Where people go on a trip, for finding looks in a pile of clothes. */
const TRIPS: Occasion[] = ["travel", "everyday", "date", "party", "work", "festival", "wedding"];

/**
 * Looks from the pieces someone picked themselves. Every top, bottom and dress they chose turns up at least once,
 * even when it isn't a perfect match: they asked for it. With only tops or only bottoms, each one gets the shoes and
 * layer that suit it best, to wear with whatever else they have.
 */
export function looksFrom(pieces: StylePiece[], { weather, taste }: Omit<Trip, "outfits">, howMany = 12): PackingLook[] {
  const looks: PackingLook[] = [];
  const key = (ids: string[]) => [...ids].sort().join();
  const add = (ids: string[], occasion: Occasion | null) => {
    if (!looks.some((l) => key(l.ids) === key(ids))) looks.push({ ids, occasion });
  };
  const main = pieces.filter((p) => ["top", "bottom", "one_piece"].includes(p.category));

  if (!coversYou(main.map((p) => p.category))) {
    const styled = new Map(pieces.map((p) => [p.id, style(p)]));
    const best = (outfit: StylePiece[], category: Category) => {
      const rate = (p: StylePiece) => scoreOutfit([...outfit, p].map((o) => styled.get(o.id)!), { occasion: "everyday", weather, taste }).score;
      return pieces.filter((p) => p.category === category).sort((a, b) => rate(b) - rate(a))[0];
    };
    for (const piece of main) {
      const outfit = [piece];
      const layer = weather !== "hot" && best(outfit, "outerwear");
      if (layer) outfit.push(layer);
      const shoes = best(outfit, "shoes");
      if (shoes) outfit.push(shoes);
      add(outfit.map((p) => p.id), null);
    }
    return looks.slice(0, howMany);
  }

  const ranked = TRIPS.map((occasion) => ({ occasion, all: rank(pieces, { occasion, weather, taste }) }));
  // What each piece looks best in comes first, so nothing they picked is missing.
  for (const piece of main) {
    if (looks.some((l) => l.ids.includes(piece.id))) continue;
    const best = ranked
      .flatMap(({ occasion, all }) => all.filter((r) => r.outfit.some((o) => o.piece.id === piece.id)).slice(0, 1).map((r) => ({ ...r, occasion })))
      .sort((a, b) => b.score - a.score)[0];
    if (best) add(best.outfit.map((o) => o.piece.id), best.occasion);
  }
  for (let round = 0; round < 3; round++)
    for (const { occasion, all } of ranked) {
      if (looks.length >= howMany) return looks;
      const [next] = choose(all, 1, looks.map((l) => l.ids));
      if (next) add(next.ids, occasion);
    }
  return looks;
}

import type { Occasion, Weather } from "../occasions.ts";
import { choose, rank, type Pick } from "./picks.ts";
import type { StylePiece } from "./score.ts";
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

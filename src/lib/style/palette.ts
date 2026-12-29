import { FAMILIES, familyOf, swatchesFromWords, type Family } from "./colour.ts";
import type { StylePiece } from "./score.ts";

export type Shade = { family: Family; /** One real colour from the closet to stand for it. */ hex: string; ids: string[] };

/** A closet as its colours, most of it first. Pieces whose colour nobody knows are left out. */
export function palette(pieces: StylePiece[]): Shade[] {
  const shades = new Map<Family, { hexes: string[]; ids: string[] }>();
  for (const { id, swatches, colour, name } of pieces) {
    const main = (swatches?.length ? swatches : swatchesFromWords(`${colour ?? ""} ${name}`))[0];
    if (!main) continue;
    const family = familyOf(main.hex);
    const shade = shades.get(family) ?? { hexes: [], ids: [] };
    shade.hexes.push(main.hex);
    shade.ids.push(id);
    shades.set(family, shade);
  }
  return [...shades]
    .map(([family, { hexes, ids }]) => ({ family, ids, hex: [...hexes].sort()[Math.floor(hexes.length / 2)] }))
    .sort((a, b) => b.ids.length - a.ids.length || FAMILIES.indexOf(a.family) - FAMILIES.indexOf(b.family));
}

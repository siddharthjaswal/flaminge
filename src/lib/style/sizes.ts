import type { Category } from "../categories.ts";

/** In centimetres. Any of them may be missing. */
export type Body = { height: number | null; chest: number | null; waist: number | null; hips: number | null; foot: number | null };
export type Fit = "fitted" | "regular" | "loose";
export type Measured = Body & { section: "men" | "women"; fit: Fit };
export const NO_BODY: Body = { height: null, chest: null, waist: null, hips: null, foot: null };

/** What a tape measure could plausibly say about an adult. Outside this it's a slip, or inches typed as centimetres. */
export const LIMITS: Record<keyof Body, [number, number]> = { height: [120, 230], chest: [65, 170], waist: [50, 170], hips: [65, 180], foot: [19, 34] };
export const plausible = (key: keyof Body, cm: number) => cm >= LIMITS[key][0] && cm <= LIMITS[key][1];

const LETTERS = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
/**
 * The upper end of each letter, from XS up. Shops differ, so these sit in the middle of what the big ones
 * print, and what someone already wears always counts for more.
 */
const UPPER = {
  men: { chest: [88, 94, 100, 108, 116, 124, 134], waist: [74, 80, 86, 94, 102, 110, 120], hips: [90, 96, 102, 108, 115, 122, 131] },
  women: { chest: [82, 88, 94, 102, 110, 118, 128], waist: [64, 70, 76, 84, 92, 101, 111], hips: [90, 96, 102, 109, 116, 124, 134] },
};

/** Which letter a measurement falls in, and how far through it, from 0 to 1. */
function place(cm: number, upper: number[]) {
  const i = upper.findIndex((limit) => cm <= limit);
  if (i < 0) return { index: upper.length - 1, through: 1 };
  const lower = i ? upper[i - 1] : upper[0] - 6;
  return { index: i, through: Math.min(1, Math.max(0, (cm - lower) / (upper[i] - lower))) };
}

/** From measurements alone. Null when the ones that matter for this kind of thing are missing. */
export function sizeFromBody(body: Measured, category: Category): string | null {
  if (category === "shoes") return body.foot ? shoeSize(body.foot).uk : null;
  if (category === "accessory") return null;
  const chart = UPPER[body.section];
  if (category === "bottom" && body.waist && body.section === "men") return String(trouserWaist(body.waist, body.fit));
  const keys = ({ top: ["chest", "waist"], outerwear: ["chest", "waist"], one_piece: ["chest", "waist", "hips"], bottom: ["waist", "hips"] } as const)[category];
  const main = body[keys[0]];
  if (!main) return null;
  // The part that needs the most room decides, or it won't close.
  const needs = keys.flatMap((key) => (body[key] ? [place(body[key], chart[key])] : []));
  // For tops the waist only matters when it's clearly the bigger one.
  const first = needs[0];
  const biggest = needs.slice(1).reduce((most, n) => (n.index > most.index + (category === "top" || category === "outerwear" ? 1 : 0) ? { ...n, index: category === "top" || category === "outerwear" ? n.index - 1 : n.index } : most), first);
  let { index } = biggest;
  if (body.fit === "loose" && biggest.through > 0.4) index++;
  if (body.fit === "fitted" && biggest.through < 0.25) index--;
  return LETTERS[Math.min(LETTERS.length - 1, Math.max(0, index))];
}

/** The number on the label of jeans, in inches. They come in twos, and a tight one is worse than a loose one. */
function trouserWaist(cm: number, fit: Fit) {
  const inches = cm / 2.54 + (fit === "loose" ? 0.8 : fit === "fitted" ? -0.6 : 0);
  return Math.max(26, Math.ceil((inches - 0.6) / 2) * 2);
}

const half = (n: number) => Math.round(n * 2) / 2;
/** From the length of a foot, heel to longest toe. Shoes are made on a form a little longer than that. */
export function shoeSize(foot: number) {
  const form = foot + 1.5;
  const uk = half((form / 2.54) * 3 - 25);
  return { uk: `UK ${uk}`, usMen: `US ${uk + 1}`, usWomen: `US ${uk + 2}`, eu: `EU ${Math.round(form * 1.5)}` };
}

export type Owned = { category: Category; brand: string | null; size: string | null };
export type SizeAdvice = { size: string; why: string };

/** The size to buy, from the best evidence there is: this brand, then what they always wear, then a tape measure. */
export function adviseSize(item: { category: Category; brand: string | null }, owned: Owned[], body: Measured | null): SizeAdvice | null {
  const same = owned.filter((o) => o.category === item.category && o.size);
  const brand = item.brand?.toLowerCase();
  const inBrand = brand ? same.filter((o) => o.brand?.toLowerCase() === brand) : [];
  const brandSize = agreed(inBrand);
  if (brandSize) return { size: brandSize, why: `You have ${inBrand.length === 1 ? "one" : inBrand.length} from ${item.brand} in this size` };
  const usual = same.length > 1 ? agreed(same) : null;
  if (usual) return { size: usual, why: "Your usual size" };
  const measured = body && sizeFromBody(body, item.category);
  return measured ? { size: measured, why: "From your measurements" } : null;
}

/** The size nearly all of them are in. Null when they disagree. */
function agreed(pieces: Owned[]) {
  const counts = new Map<string, number>();
  for (const { size } of pieces) counts.set(size!, (counts.get(size!) ?? 0) + 1);
  const [top] = [...counts].sort((a, b) => b[1] - a[1]);
  return top && top[1] / pieces.length >= 0.7 ? top[0] : null;
}

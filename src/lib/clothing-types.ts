import type { Category } from "./categories.ts";

export const WORN_BY = [
  ["men", "Men's"],
  ["women", "Women's"],
  ["unisex", "Unisex"],
] as const;
export type WornBy = (typeof WORN_BY)[number][0];
export const isWornBy = (value: unknown): value is WornBy => WORN_BY.some(([id]) => id === value);

type Type = {
  id: string;
  label: string;
  category: Category;
  /** Only offered for these. Left out when anyone wears it. */
  only?: "men" | "women";
  /** Other words shops use for it. The label itself always counts. */
  also?: RegExp;
  /** How it's meant to sit, for the kinds an AI likes to turn into something more ordinary. */
  cut?: string;
};

/**
 * What a piece is, more exactly than its category. Ids are stored, so rename labels freely but never ids.
 * Within a name, the entry that matches the most letters wins, so "oversized t-shirt" beats "t-shirt".
 */
export const TYPES: Type[] = [
  { id: "t-shirt", label: "T-Shirt", category: "top", also: /\bt ?-?shirts?\b|\btees?\b/i },
  { id: "oversized-t-shirt", label: "Oversized T-Shirt", category: "top", cut: "Keep it loose and boxy, with dropped shoulders and wide sleeves to the elbow.", also: /\b(oversized?|boxy|baggy)\b.*\b(t ?-?shirts?|tees?)\b/i },
  { id: "long-sleeve-t-shirt", label: "Long-Sleeve T-Shirt", category: "top", also: /\b(long|full)[- ]sleeved?\b.*\b(t ?-?shirts?|tees?|top)\b/i },
  { id: "polo", label: "Polo Shirt", category: "top", cut: "Keep the soft collar and the short row of buttons.", also: /\bpolos?\b(.*\b(t ?-?shirts?|shirts?)\b)?/i },
  { id: "shirt", label: "Shirt", category: "top", also: /\bshirts?\b/i },
  { id: "henley", label: "Henley", category: "top" },
  { id: "tank-top", label: "Tank Top", category: "top", also: /\b(tanks?|vest|camisole|singlet)\b/i },
  { id: "crop-top", label: "Crop Top", category: "top", only: "women", cut: "Keep it short, ending above the waist.", also: /\bcrop(ped)? (top|tee)\b/i },
  { id: "blouse", label: "Blouse", category: "top", only: "women" },
  { id: "kurta", label: "Kurta", category: "top", cut: "Keep its full length, falling to the thigh or knee, with side slits.", also: /\bkurtas?\b/i },
  { id: "kurti", label: "Kurti", category: "top", only: "women", also: /\bkurtis?\b/i },
  { id: "sweater", label: "Sweater", category: "top", also: /\b(sweaters?|jumpers?|pullovers?)\b/i },
  { id: "sweatshirt", label: "Sweatshirt", category: "top" },
  { id: "hoodie", label: "Hoodie", category: "outerwear" },

  { id: "jeans", label: "Jeans", category: "bottom", also: /\bjeans?\b/i },
  { id: "trousers", label: "Trousers", category: "bottom", also: /\b(trousers?|pants?|slacks)\b/i },
  { id: "chinos", label: "Chinos", category: "bottom", also: /\bchinos?\b/i },
  { id: "cargo-trousers", label: "Cargo Trousers", category: "bottom", cut: "Keep the side pockets and the loose leg.", also: /\bcargos?\b(.*\b(trousers?|pants?|jeans)\b)?/i },
  { id: "joggers", label: "Joggers", category: "bottom", also: /\b(joggers?|track ?pants?|sweatpants)\b/i },
  { id: "shorts", label: "Shorts", category: "bottom" },
  { id: "skirt", label: "Skirt", category: "bottom", only: "women", also: /\bskirts?\b/i },
  { id: "leggings", label: "Leggings", category: "bottom", only: "women", also: /\b(leggings?|jeggings?)\b/i },
  { id: "palazzos", label: "Palazzos", category: "bottom", only: "women", cut: "Keep the very wide, flowing legs.", also: /\bpalazzos?\b/i },
  { id: "churidar", label: "Churidar", category: "bottom" },
  { id: "salwar", label: "Salwar", category: "bottom", only: "women" },
  { id: "dhoti", label: "Dhoti", category: "bottom", only: "men" },

  { id: "dress", label: "Dress", category: "one_piece", only: "women", also: /\bdress(es)?\b/i },
  { id: "maxi-dress", label: "Maxi Dress", category: "one_piece", only: "women" },
  { id: "gown", label: "Gown", category: "one_piece", only: "women" },
  { id: "jumpsuit", label: "Jumpsuit", category: "one_piece", also: /\b(jumpsuits?|playsuits?|rompers?)\b/i },
  { id: "dungarees", label: "Dungarees", category: "one_piece", also: /\b(dungarees?|overalls)\b/i },
  { id: "co-ord", label: "Co-Ord Set", category: "one_piece", also: /\bco-?ords?( sets?)?\b/i },
  { id: "suit", label: "Suit", category: "one_piece" },
  { id: "kurta-set", label: "Kurta Set", category: "one_piece", also: /\bkurta\b.*\bset\b/i },
  { id: "sherwani", label: "Sherwani", category: "one_piece", only: "men" },
  { id: "saree", label: "Saree", category: "one_piece", only: "women", also: /\bsar(ee|i)s?\b/i },
  { id: "lehenga", label: "Lehenga", category: "one_piece", only: "women", also: /\blehengas?\b/i },
  { id: "anarkali", label: "Anarkali", category: "one_piece", only: "women" },

  { id: "jacket", label: "Jacket", category: "outerwear", also: /\b(jackets?|parkas?)\b/i },
  { id: "denim-jacket", label: "Denim Jacket", category: "outerwear", also: /\b(denim|jean|trucker) jackets?\b/i },
  { id: "leather-jacket", label: "Leather Jacket", category: "outerwear" },
  { id: "bomber-jacket", label: "Bomber Jacket", category: "outerwear", also: /\bbombers?( jackets?)?\b/i },
  { id: "puffer-jacket", label: "Puffer Jacket", category: "outerwear", also: /\bpuffers?( jackets?)?\b/i },
  { id: "blazer", label: "Blazer", category: "outerwear" },
  { id: "coat", label: "Coat", category: "outerwear" },
  { id: "trench-coat", label: "Trench Coat", category: "outerwear" },
  { id: "cardigan", label: "Cardigan", category: "outerwear" },
  { id: "overshirt", label: "Overshirt", category: "outerwear", also: /\b(overshirts?|shackets?)\b/i },
  { id: "waistcoat", label: "Waistcoat", category: "outerwear", also: /\b(waistcoats?|gilets?)\b/i },
  { id: "nehru-jacket", label: "Nehru Jacket", category: "outerwear", only: "men", also: /\b(nehru jackets?|bandhgalas?)\b/i },
  { id: "shrug", label: "Shrug", category: "outerwear", only: "women" },
  { id: "dupatta", label: "Dupatta", category: "outerwear", only: "women" },

  { id: "sneakers", label: "Sneakers", category: "shoes", also: /\b(sneakers?|trainers?)\b/i },
  { id: "running-shoes", label: "Running Shoes", category: "shoes", also: /\b(running|sports|training) shoes?\b/i },
  { id: "loafers", label: "Loafers", category: "shoes", also: /\b(loafers?|moccasins?)\b/i },
  { id: "formal-shoes", label: "Formal Shoes", category: "shoes", also: /\b(formal|dress|derby|oxford|brogue) shoes?\b|\b(derbys?|oxfords|brogues)\b/i },
  { id: "boots", label: "Boots", category: "shoes", also: /\bboots?\b/i },
  { id: "sandals", label: "Sandals", category: "shoes", also: /\bsandals?\b/i },
  { id: "slippers", label: "Slippers", category: "shoes", also: /\b(slippers?|chappals?)\b/i },
  { id: "flip-flops", label: "Flip-Flops", category: "shoes", also: /\bflip[- ]?flops?\b/i },
  { id: "slides", label: "Slides", category: "shoes", also: /\b(slides|sliders)\b/i },
  { id: "clogs", label: "Clogs", category: "shoes", also: /\b(clogs?|crocs?)\b/i },
  { id: "high-tops", label: "High-Tops", category: "shoes", also: /\bhigh[- ]?tops?\b/i },
  { id: "chelsea-boots", label: "Chelsea Boots", category: "shoes" },
  { id: "ankle-boots", label: "Ankle Boots", category: "shoes" },
  { id: "knee-boots", label: "Knee-High Boots", category: "shoes", only: "women", also: /\bknee[- ]?high( boots?)?\b/i },
  { id: "espadrilles", label: "Espadrilles", category: "shoes", also: /\bespadrilles?\b/i },
  { id: "mules", label: "Mules", category: "shoes", also: /\bmules?\b/i },
  { id: "wedges", label: "Wedges", category: "shoes", only: "women", also: /\bwedges?\b/i },
  { id: "peshawari", label: "Peshawari Sandals", category: "shoes", also: /\bpeshawaris?( sandals?| chappals?)?\b/i },
  { id: "heels", label: "Heels", category: "shoes", only: "women", also: /\b(heels?|pumps|stilettos?)\b/i },
  { id: "flats", label: "Flats", category: "shoes", only: "women", also: /\b(flats|ballerinas?)\b/i },
  { id: "juttis", label: "Juttis", category: "shoes", also: /\b(juttis?|mojaris?)\b/i },
  { id: "kolhapuris", label: "Kolhapuris", category: "shoes", also: /\bkolhapuris?( sandals?| chappals?)?\b/i },

  { id: "sunglasses", label: "Sunglasses", category: "accessory", also: /\b(sun ?glasses|shades|aviators?|wayfarers?)\b/i },
  { id: "glasses", label: "Glasses", category: "accessory", also: /\b(eye ?glasses|spectacles|specs)\b/i },
  { id: "watch", label: "Watch", category: "accessory", also: /\b(wrist ?watch|smart ?watch|watch)(es)?\b/i },
  { id: "handbag", label: "Handbag", category: "accessory", also: /\b(hand ?bags?|shoulder bags?|bags?)\b/i },
  { id: "tote-bag", label: "Tote Bag", category: "accessory", also: /\btotes?( bags?)?\b/i },
  { id: "crossbody-bag", label: "Crossbody Bag", category: "accessory", also: /\b(cross-?body|sling)( bags?)?\b/i },
  { id: "clutch", label: "Clutch", category: "accessory", also: /\b(clutch(es)?|potlis?)( bags?)?\b/i },
  { id: "backpack", label: "Backpack", category: "accessory", also: /\b(back ?packs?|ruck ?sacks?)\b/i },
  { id: "belt", label: "Belt", category: "accessory", also: /\bbelts?\b/i },
  { id: "cap", label: "Cap", category: "accessory", also: /\b(caps?|snapbacks?)\b/i },
  { id: "hat", label: "Hat", category: "accessory", also: /\b(hats?|fedoras?)\b/i },
  { id: "beanie", label: "Beanie", category: "accessory" },
  { id: "pagri", label: "Pagri", category: "accessory", only: "men", also: /\b(pagris?|turbans?|safas?)\b/i },
  { id: "scarf", label: "Scarf", category: "accessory", also: /\b(scarf|scarves|mufflers?)\b/i },
  { id: "shawl", label: "Shawl", category: "accessory", also: /\b(shawls?|stoles?|pashminas?)\b/i },
  { id: "tie", label: "Tie", category: "accessory", also: /\b(neck ?ties?|ties?)$/i },
  { id: "bow-tie", label: "Bow Tie", category: "accessory", also: /\bbow[- ]?ties?\b/i },
  { id: "pocket-square", label: "Pocket Square", category: "accessory" },
  { id: "necklace", label: "Necklace", category: "accessory", also: /\b(necklaces?|chains?|pendants?|chokers?)\b/i },
  { id: "earrings", label: "Earrings", category: "accessory", also: /\b(ear ?rings?|jhumkas?|hoops|studs)\b/i },
  { id: "bracelet", label: "Bracelet", category: "accessory", also: /\b(bracelets?|kadas?)\b/i },
  { id: "bangles", label: "Bangles", category: "accessory", only: "women", also: /\bbangles?\b/i },
  { id: "ring", label: "Ring", category: "accessory", also: /\brings?\b/i },
  { id: "maang-tikka", label: "Maang Tikka", category: "accessory", only: "women", also: /\b(maang )?tikkas?\b/i },
  { id: "anklet", label: "Anklet", category: "accessory", only: "women", also: /\b(anklets?|payals?)\b/i },
  { id: "gloves", label: "Gloves", category: "accessory", also: /\bgloves?\b/i },
];

/** Looked at, and none of the above. */
export const OTHER = "other";
export const typeOf = (id: string | null | undefined) => TYPES.find((t) => t.id === id) ?? null;
export const isTypeId = (value: unknown): value is string => value === OTHER || TYPES.some((t) => t.id === value);

/** The types to choose from. Someone who picks "Women's" isn't offered a dhoti, but one already picked stays. */
export const typesFor = (category: Category, wornBy: WornBy | null, picked?: string | null) =>
  TYPES.filter(
    (t) => t.category === category && (!t.only || !wornBy || wornBy === "unisex" || t.only === wornBy || t.id === picked),
  );

/** A first guess from a product's name. The person can always change it. */
export function guessType(name: string) {
  // "Saree with blouse" is a saree. What comes along with it is an extra.
  return lastType(name.split(/\bwith\b|\||\+/i)[0]) ?? lastType(name);
}

function lastType(name: string) {
  let best: Type | null = null;
  let most = 0;
  // Fabric and cut come first in a name and the garment last, so of two different ones the later wins: "shirt dress".
  let end = -1;
  for (const type of TYPES) {
    for (const words of [new RegExp(`\\b${type.label}\\b`, "i"), type.also]) {
      const found = words?.exec(name);
      if (!found) continue;
      const foundEnd = found.index + found[0].length;
      if (foundEnd < end || (foundEnd === end && found[0].length <= most)) continue;
      [best, most, end] = [type, found[0].length, foundEnd];
    }
  }
  return best;
}

export type Kind = { category: Category; type: string | null; wornBy: WornBy | null };

/** What to call it in an instruction to the AI, such as "men's oversized t-shirt". */
export function inWords({ category, type, wornBy }: Kind) {
  const kind = typeOf(type)?.label.toLowerCase() ?? { top: "top", bottom: "bottom", one_piece: "one-piece", outerwear: "outer layer", shoes: "footwear", accessory: "accessory" }[category];
  return wornBy && wornBy !== "unisex" ? `${wornBy}'s ${kind}` : kind;
}

const LETTERS = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
const count = (from: number, to: number, step = 1) =>
  Array.from({ length: (to - from) / step + 1 }, (_, i) => String(from + i * step));
export const SIZES: Record<Category, string[]> = {
  top: LETTERS,
  outerwear: LETTERS,
  one_piece: [...LETTERS, "One Size"],
  bottom: [...count(26, 40, 2), ...LETTERS],
  accessory: ["One Size", "S", "M", "L"],
  shoes: [...count(3, 12).map((n) => `UK ${n}`), ...count(5, 13).map((n) => `US ${n}`)],
};

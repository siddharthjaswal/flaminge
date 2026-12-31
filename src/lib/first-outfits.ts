import type { Category } from "./categories.ts";
import type { Garment } from "./closet.ts";
import type { PoseId } from "./poses.ts";

/**
 * What a new person can be dressed in before their closet has anything in it. Ours, not theirs, so none of it ends up
 * in their closet. The pictures are in public/samples/outfits: the whole outfit laid flat. They were made with AI.
 */
export const FIRST_OUTFITS = [
  { id: "w-wedding", for: "women", occasion: "Cousin's wedding", name: "Red silk saree", category: "one_piece", type: "saree", flat: false, words: "a women's saree with its blouse", line: "One photo, and you're in a silk saree." },
  { id: "m-wedding", for: "men", occasion: "Cousin's wedding", name: "Emerald silk kurta set", category: "one_piece", type: null, flat: true, words: "a men's outfit: a long kurta, and churidar trousers to go under it", line: "One photo, and you're ready for the wedding." },
  { id: "w-brunch", for: "women", occasion: "Sunday brunch", name: "Plum tee and pleated skirt", category: "one_piece", type: null, flat: true, words: "a women's outfit: a t-shirt and a pleated midi skirt", line: "One photo, and you're dressed for brunch." },
  { id: "m-date", for: "men", occasion: "Date night", name: "Black polo and camel trousers", category: "one_piece", type: null, flat: true, words: "a men's outfit: a knitted polo shirt and pleated trousers", line: "One photo, and date night is sorted." },
  { id: "w-work", for: "women", occasion: "Friday at work", name: "Teal shirt and cream trousers", category: "one_piece", type: null, flat: true, words: "a women's outfit: a short-sleeved shirt and wide trousers", line: "One photo, and Friday is sorted." },
  { id: "m-work", for: "men", occasion: "Friday at work", name: "Oxford shirt and navy chinos", category: "one_piece", type: null, flat: true, words: "a men's outfit: a long-sleeved shirt and chinos", line: "One photo, and Friday is sorted." },
  { id: "w-diwali", for: "women", occasion: "Diwali at home", name: "Ivory kurta and cream trousers", category: "one_piece", type: null, flat: true, words: "a women's outfit: a kurta and wide trousers", line: "One photo, and you're ready for Diwali." },
  { id: "m-weekend", for: "men", occasion: "The weekend", name: "Rust overshirt and jeans", category: "one_piece", type: null, flat: true, words: "a men's outfit: an overshirt worn open over a white t-shirt, and jeans", line: "One photo, and the weekend has started." },
] as const satisfies {
  id: string;
  for: "women" | "men";
  occasion: string;
  name: string;
  category: Category;
  type: string | null;
  /** Cut out, so it can lie on any colour. The saree is a photo of it folded up. */
  flat: boolean;
  /** For the AI, which gets one picture with everything in it. */
  words: string;
  /** What they're told once they see themselves in it. */
  line: string;
}[];
export type FirstOutfit = (typeof FIRST_OUTFITS)[number];

/** One of these by chance. They're open, so the outfit someone sees for the first time isn't behind their arms. */
export const FIRST_POSES: PoseId[] = ["hip", "pocket", "ankles", "walking"];
export const firstOutfit = (id: unknown): FirstOutfit | null => FIRST_OUTFITS.find((outfit) => outfit.id === id) ?? null;
export const outfitPicture = (id: string) => `/samples/outfits/${id}.webp`;

/** Stands where the clothes would in a look, so that it has a name and a picture. Its id is nobody's garment. */
export function asGarment({ id, name, category, type, for: wornBy, flat }: FirstOutfit): Garment {
  return { id: `ours-${id}`, name, category, type, wornBy, detail: "", brand: null, price: null, note: "", imageUrl: outfitPicture(id), isCutout: flat, cutout: "done", wished: false, tag: null };
}

import type { Category } from "../categories.ts";
import { guessType } from "../clothing-types.ts";

/**
 * How dressy a piece is, from 0 (slippers) to 5 (a gown); how warm, from 0 (a vest top) to 5 (a puffer);
 * and whether it's Indian wear, which has its own idea of what goes with what.
 */
export type Traits = { dressy: number; warm: number; indian: boolean };
const t = (dressy: number, warm: number, indian = false): Traits => ({ dressy, warm, indian });

const BY_TYPE: Record<string, Traits> = {
  "t-shirt": t(1.2, 1), "oversized-t-shirt": t(1, 1), "long-sleeve-t-shirt": t(1.5, 2), polo: t(2.2, 1), shirt: t(3, 1.5), henley: t(1.6, 2),
  "tank-top": t(0.6, 0), "crop-top": t(1.6, 0.5), blouse: t(3, 1), kurta: t(3.2, 1.2, true), kurti: t(2.6, 1, true), sweater: t(2.2, 3.5), sweatshirt: t(1, 3),
  jeans: t(1.7, 2), trousers: t(3.4, 1.8), chinos: t(2.7, 1.6), "cargo-trousers": t(1.1, 1.8), joggers: t(0.6, 2), shorts: t(0.7, 0),
  skirt: t(2.6, 0.8), leggings: t(1.2, 1.5), palazzos: t(2.8, 0.8, true), churidar: t(3.2, 1.2, true), salwar: t(3, 1, true), dhoti: t(4, 0.8, true),
  dress: t(3, 0.9), "maxi-dress": t(3.2, 1), gown: t(5, 1), jumpsuit: t(3, 1.2), dungarees: t(1.2, 1.8), "co-ord": t(2.8, 1.2), suit: t(4.5, 2.5),
  "kurta-set": t(3.8, 1.2, true), sherwani: t(5, 2.6, true), saree: t(4.5, 1.2, true), lehenga: t(5, 1.6, true), anarkali: t(4.5, 1.5, true),
  hoodie: t(0.8, 3.4), jacket: t(2, 3), "denim-jacket": t(1.6, 2.6), "leather-jacket": t(2.2, 3), "bomber-jacket": t(1.7, 3), "puffer-jacket": t(1, 5),
  blazer: t(4, 2.4), coat: t(3.6, 4.5), "trench-coat": t(3.5, 3), cardigan: t(2.2, 2.6), overshirt: t(1.7, 2.2), waistcoat: t(4, 1.6),
  "nehru-jacket": t(4.2, 1.8, true), shrug: t(2.4, 1), dupatta: t(3.4, 0.5, true),
  sneakers: t(1.4, 1), "running-shoes": t(0.4, 1), "high-tops": t(1.2, 1.4), loafers: t(3, 1), "formal-shoes": t(4.6, 1.2), boots: t(2.4, 2.6),
  "chelsea-boots": t(3, 2.2), "ankle-boots": t(2.7, 2.2), "knee-boots": t(3, 3), sandals: t(1.6, 0), slippers: t(0, 0.2), "flip-flops": t(0, 0),
  slides: t(0.2, 0), clogs: t(0.3, 0.4), espadrilles: t(2, 0.4), mules: t(2.6, 0.4), wedges: t(3, 0.3), heels: t(4, 0.5), flats: t(2.7, 0.6),
  juttis: t(3.6, 0.6, true), kolhapuris: t(2.6, 0, true), peshawari: t(2.8, 0.2, true),
  sunglasses: t(2, 0), glasses: t(2, 0), watch: t(3, 0), handbag: t(3, 0), "tote-bag": t(1.6, 0), "crossbody-bag": t(2, 0), clutch: t(4.2, 0),
  backpack: t(0.8, 0), belt: t(2.6, 0), cap: t(0.8, 0.4), hat: t(2.2, 0.4), beanie: t(1, 2), pagri: t(4.6, 0.5, true), scarf: t(2.4, 2.4), shawl: t(3.4, 2.4, true),
  tie: t(4.4, 0), "bow-tie": t(4.8, 0), "pocket-square": t(4.4, 0), necklace: t(3.4, 0), earrings: t(3, 0), bracelet: t(2.6, 0), bangles: t(3.6, 0, true),
  ring: t(2.8, 0), "maang-tikka": t(4.8, 0, true), anklet: t(2.8, 0, true), gloves: t(2.4, 2.4),
};
const BY_CATEGORY: Record<Category, Traits> = {
  top: t(2, 1.2), bottom: t(2.2, 1.6), one_piece: t(3.2, 1.1), outerwear: t(2.4, 2.8), shoes: t(2, 1), accessory: t(2.4, 0),
};

export type Kindish = { name: string; category: Category; type: string | null };

/** From its type, or failing that from its name, or failing that from what most of its kind are like. */
export function traitsOf({ name, category, type }: Kindish): Traits {
  const guessed = type && BY_TYPE[type] ? type : guessType(name);
  const id = typeof guessed === "string" ? guessed : guessed?.category === category ? guessed.id : null;
  const base = (id && BY_TYPE[id]) || BY_CATEGORY[category];
  return { ...base, dressy: Math.min(5, Math.max(0, base.dressy + fabric(name))), warm: base.warm + cosiness(name) };
}

/** Silk dresses a thing up and rips dress it down. */
function fabric(name: string) {
  if (/\b(silk|satin|velvet|sequin\w*|embroidered|embellished|zari|brocade|banarasi|chikankari|lace)\b/i.test(name)) return 0.7;
  if (/\b(linen|pleated|tailored|formal|structured)\b/i.test(name)) return 0.3;
  if (/\b(ripped|distressed|graphic|printed|gym|sports?|track|baggy|cargo)\b/i.test(name)) return -0.6;
  return 0;
}
const cosiness = (name: string) =>
  /\b(wool\w*|fleece|cashmere|thermal|quilted|padded|corduroy|velvet|knit\w*)\b/i.test(name) ? 0.8 : /\b(linen|cotton|chiffon|sleeveless|mesh)\b/i.test(name) ? -0.3 : 0;

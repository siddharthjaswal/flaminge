import type { Category } from "./categories";
import type { Garment } from "./closet";

/**
 * Four people and their clothes, for the pages that show what the app does. All of it was made with AI, and nobody
 * here is real. In public/samples each has a folder: every top with every bottom, one festive outfit called "best",
 * the plain photo it all started from, and a face to pick them by.
 */
export const PEOPLE = [
  { id: "asha", name: "Asha", wears: "women" },
  { id: "marcus", name: "Marcus", wears: "men" },
  { id: "emma", name: "Emma", wears: "women" },
  { id: "arjun", name: "Arjun", wears: "men" },
] as const;
export type Person = (typeof PEOPLE)[number];
export type PersonId = Person["id"];

type Sample = [id: string, name: string, category: Category];
const CLOTHES: Record<Person["wears"], Sample[]> = {
  women: [
    ["shirt", "Teal camp shirt", "top"],
    ["kurta", "Ivory kurta", "top"],
    ["tee", "Plum tee", "top"],
    ["trousers", "Cream trousers", "bottom"],
    ["jeans", "Indigo jeans", "bottom"],
    ["skirt", "Rose pleated skirt", "bottom"],
  ],
  men: [
    ["polo", "Black knit polo", "top"],
    ["oxford", "Blue Oxford shirt", "top"],
    ["overshirt", "Rust overshirt", "top"],
    ["camel", "Camel trousers", "bottom"],
    ["chinos", "Navy chinos", "bottom"],
    ["denim", "Blue jeans", "bottom"],
  ],
};

const asGarment = ([id, name, category]: Sample): Garment => ({
  id,
  name,
  category,
  type: null,
  wornBy: null,
  detail: "",
  brand: null,
  price: null,
  note: "",
  wished: false,
  tag: null,
  isCutout: true,
  cutout: "done",
  imageUrl: `/samples/${id}.webp`,
});
export const SAMPLE_CLOTHES = { women: CLOTHES.women.map(asGarment), men: CLOTHES.men.map(asGarment) };

/** A picture of one of them: in a top and a bottom, in their "best", or in the "plain" photo. */
export const picture = (who: PersonId, ...wearing: string[]) => `/samples/${who}/${wearing.join("-")}.webp`;

import type { Garment } from "./closet";

/** The clothes on the intro page. They and the person wearing them were made with AI. */
const SAMPLES = {
  shirt: { name: "Teal camp shirt", category: "top" },
  kurta: { name: "Ivory kurta", category: "top" },
  tee: { name: "Plum tee", category: "top" },
  trousers: { name: "Cream trousers", category: "bottom" },
  jeans: { name: "Indigo jeans", category: "bottom" },
  skirt: { name: "Rose pleated skirt", category: "bottom" },
} satisfies Record<string, Pick<Garment, "name" | "category">>;

export const SAMPLE_GARMENTS: Garment[] = Object.entries(SAMPLES).map(([id, { name, category }]) => ({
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
}));

/** There's a picture of every top with every bottom, and of the saree. */
export const wearing = (...ids: string[]) => `/samples/wearing-${ids.join("-")}.webp`;

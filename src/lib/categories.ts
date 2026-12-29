import type { garmentCategory } from "./db/schema";

export type Category = (typeof garmentCategory.enumValues)[number];

export const CATEGORIES: { value: Category; label: string; plural: string; example: string }[] = [
  { value: "top", label: "Top", plural: "Tops", example: "Shirt, tee, kurta, sweater" },
  { value: "bottom", label: "Bottom", plural: "Bottoms", example: "Jeans, trousers, skirt" },
  { value: "one_piece", label: "One-piece", plural: "One-pieces", example: "Dress, jumpsuit, saree" },
  { value: "outerwear", label: "Layer", plural: "Layers", example: "Jacket, coat, blazer" },
  { value: "shoes", label: "Shoes", plural: "Shoes", example: "Sneakers, heels, boots" },
];

export function isCategory(value: unknown): value is Category {
  return CATEGORIES.some((c) => c.value === value);
}

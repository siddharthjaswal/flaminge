import "server-only";
import { CATEGORIES, isCategory, type Category } from "./categories";
import { askJson } from "./gemini";

export type Details = {
  name: string | null;
  category: Category | null;
  colour: string | null;
  brand: string | null;
  size: string | null;
};

const PROMPT = `Describe the main garment in this photo for a wardrobe app.
colour: one or two plain words, such as "navy" or "white and red".
name: two to four words including the colour, in sentence case, without the brand.
brand and size: only if you can read them on a label or logo in the photo. Otherwise null. Never guess.`;

const text = { type: "string" };
const maybe = { type: ["string", "null"] };
const SCHEMA = {
  type: "object",
  properties: {
    category: { type: "string", enum: CATEGORIES.map((c) => c.value) },
    colour: text,
    name: text,
    brand: maybe,
    size: maybe,
  },
  required: ["category", "colour", "name", "brand", "size"],
};

export async function describeGarment(photo: Buffer): Promise<Details> {
  const found = (await askJson("Reading photos", PROMPT, [photo], SCHEMA)) as Record<string, unknown>;
  const read = (key: string, max: number) => {
    const value = found[key];
    return typeof value === "string" && value.trim() && value !== "null" ? value.trim().slice(0, max) : null;
  };
  return {
    name: read("name", 120),
    category: isCategory(found.category) ? found.category : null,
    colour: read("colour", 40),
    brand: read("brand", 60),
    size: read("size", 20),
  };
}

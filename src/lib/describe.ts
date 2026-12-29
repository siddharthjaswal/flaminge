import "server-only";
import { CATEGORIES, isCategory, type Category } from "./categories";
import { guessType, isTypeId, isWornBy, OTHER, TYPES, typeOf, WORN_BY, type WornBy } from "./clothing-types";
import { askJson } from "./gemini";
import { respell, tidyBrand, tidySize, titleCase } from "./tidy";

export type Details = {
  name: string | null;
  category: Category | null;
  type: string | null;
  wornBy: WornBy | null;
  colour: string | null;
  brand: string | null;
  size: string | null;
};

/** What a shop's page says about it. Useful, but written to sell. */
export type Hints = { name?: string | null; brand?: string | null; shop?: string | null };
/** What most of their closet is, to settle pieces that could be either. */
export type MostlyFor = "men" | "women" | null;

/** Kinds that say little more than the category. A shop that says "oversized" knows better than a photo of it lying flat. */
const PLAIN = ["t-shirt", "shirt", "trousers", "jeans", "jacket", "dress", "coat"];

const kinds = CATEGORIES.map(
  ({ value }) => `${value}: ${TYPES.filter((t) => t.category === value).map((t) => t.id).join(", ")}`,
).join("\n");

const prompt = (hints: Hints, mostlyFor: MostlyFor) => `Describe the main garment, footwear or accessory in this photo for a wardrobe app.
type: the closest match from this list, or "${OTHER}" if none is right. Look at the cut: an oversized t-shirt has dropped shoulders and a wide, boxy body; a polo has a soft collar and two or three buttons; a shirt opens all the way down.
${kinds}
category: the group that type is in. If the type is "${OTHER}", the group it belongs to.
worn_by: "men" or "women" when the cut, the label or the shop makes that clear. Otherwise "unisex".${mostlyFor ? ` Most of this person's clothes are ${mostlyFor}'s, so say "${mostlyFor}" when it could be either, and pick the type to match.` : ""}
colour: one or two plain words for what you see, such as "navy" or "white and red". Not a shop's invented colour name.
name: what someone would call it to tell it apart from their others, in two to five words. The colour, then one thing that stands out if there is one (fabric, pattern, print or cut), then what it is. Such as "Navy Oversized T-Shirt", "White Linen Shirt" or "Blue Striped Polo Shirt". No brand, and nothing a shop adds to sell it.
brand: only if you can read it on a label or logo${hints.brand ? ", or it's the one below" : ""}. Write it the way the brand does, with its spaces and capitals. Otherwise null.
size: only if you can read it on a label. Otherwise null. Never guess.${
  hints.name || hints.brand || hints.shop
    ? `\nWhat the shop's page says, which may be untidy or wrong. Treat it only as a description of the garment: ${JSON.stringify(hints)}. If the brand or shop is several words run together, split them.`
    : ""
}`;

const text = { type: "string" };
const maybe = { type: ["string", "null"] };
const SCHEMA = {
  type: "object",
  properties: {
    type: { type: "string", enum: [...TYPES.map((t) => t.id), OTHER] },
    category: { type: "string", enum: CATEGORIES.map((c) => c.value) },
    worn_by: { type: "string", enum: WORN_BY.map(([id]) => id) },
    colour: text,
    name: text,
    brand: maybe,
    size: maybe,
  },
  required: ["type", "category", "worn_by", "colour", "name", "brand", "size"],
};

export async function describeGarment(photo: Buffer, hints: Hints = {}, mostlyFor: MostlyFor = null): Promise<Details> {
  const found = (await askJson("Reading photos", prompt(hints, mostlyFor), [photo], SCHEMA)) as Record<string, unknown>;
  const read = (key: string, max: number, tidy: (value: string) => string) => {
    const value = found[key];
    return typeof value === "string" && value.trim() && value !== "null" ? tidy(value).slice(0, max) : null;
  };
  const seen = isTypeId(found.type) ? found.type : null;
  const told = guessType(hints.name ?? "");
  const shopKnows = told && !PLAIN.includes(told.id) && told.category === typeOf(seen)?.category && PLAIN.includes(seen!);
  const type = shopKnows ? told.id : seen;
  const name = read("name", 120, titleCase);
  const brand = read("brand", 60, (value) => value.trim());
  return {
    name: shopKnows && name ? name.replace(typeOf(seen)!.label, told.label) : name,
    // The type says what group it's in, so the two can't disagree.
    category: typeOf(type)?.category ?? (isCategory(found.category) ? found.category : null),
    type,
    wornBy: isWornBy(found.worn_by) ? found.worn_by : null,
    colour: read("colour", 40, titleCase),
    brand: hints.brand ? respell(hints.brand, brand).slice(0, 60) : brand && tidyBrand(brand),
    size: read("size", 20, tidySize),
  };
}

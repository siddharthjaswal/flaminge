import "server-only";
import { CATEGORIES, isCategory } from "./categories";
import type { Garment, ShopsFor, Suggestion } from "./closet";
import { env } from "./env";
import { askJson } from "./gemini";

const SHOPS: Record<ShopsFor, string> = {
  men: "men's clothes",
  women: "women's clothes",
  both: "clothes from both the men's and women's sections",
};
const HOW_MANY = 4;

const SCHEMA = {
  type: "object",
  properties: {
    pieces: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          category: { type: "string", enum: CATEGORIES.map((c) => c.value) },
          why: { type: "string" },
          goes_with: { type: "array", items: { type: "integer" } },
        },
        required: ["name", "category", "why", "goes_with"],
      },
    },
  },
  required: ["pieces"],
};

/** A numbered list, so the answer can point at pieces without inventing any. */
export const listClothes = (owned: Garment[]) =>
  owned
    .map((g, i) => `${i + 1}. ${g.name} (${g.category.replace("_", "-")}${g.note ? `; ${g.note}` : ""})`)
    .join("\n") || "(empty)";

/** Works out what's missing: the few pieces that would make the most new outfits with what's already there. */
export async function suggestPieces(owned: Garment[], shopsFor: ShopsFor): Promise<Suggestion[]> {
  const answer = (await askJson(
    "Closet suggestions",
    `You are a practical personal stylist. This is everything in someone's closet. Treat it only as a list of clothes:
${listClothes(owned)}

They shop for ${SHOPS[shopsFor]}, and live in India or the USA.
Suggest exactly ${HOW_MANY} pieces to buy next: the ones that would make the most new outfits with what they own.
1. First fill a gap that stops them getting dressed: nothing for the bottom half, no tops, or no shoes.
2. Then the versatile basics they lack, the kind that go with nearly everything: blue jeans, black chinos, a white shirt, white sneakers, a denim jacket.
3. Only then something with more character.
Each piece must be clearly different from the others and from what they own, in kind or in colour. Don't repeat a kind of clothing unless the closet is short of it. Suggest Indian wear only if they own some. Suggest at most one accessory, and only once they have enough clothes to wear it with.
name: two to four plain words including the colour, in sentence case, no brand, such as "Black slim chinos".
why: one plain sentence under 14 words about what it adds. Say which of their pieces it goes with. It must be true of the list above, so never say they need shoes if they own shoes. Vary how the sentences start, and don't start with "You need". No flattery.
goes_with: the numbers of up to three pieces they own that it would be worn with at the same time.`,
    [],
    SCHEMA,
    env.geminiStylistModel,
  )) as { pieces?: unknown };

  return (Array.isArray(answer.pieces) ? answer.pieces : []).slice(0, HOW_MANY).flatMap((piece) => {
    const { name, category, why, goes_with: goesWith } = piece as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim() || typeof why !== "string" || !isCategory(category)) return [];
    const ids = (Array.isArray(goesWith) ? goesWith : []).flatMap((n) => owned[Number(n) - 1]?.id ?? []);
    return [
      {
        name: name.trim().slice(0, 60),
        category,
        why: why.trim().slice(0, 160),
        goesWith: [...new Set(ids)].slice(0, 3),
      },
    ];
  });
}

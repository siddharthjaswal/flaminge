import assert from "node:assert/strict";
import { test } from "node:test";
import type { Category } from "../categories.ts";
import { packFor } from "./pack.ts";
import { topPicks, waysToWear } from "./picks.ts";
import { learn } from "./taste.ts";

const piece = (name: string, category: Category, type: string) => ({ id: name, name, category, type, colour: null, swatches: null });
const closet = [
  piece("Navy Shirt", "top", "shirt"), piece("White Shirt", "top", "shirt"), piece("Olive Shirt", "top", "shirt"),
  piece("Black Jeans", "bottom", "jeans"), piece("Beige Trousers", "bottom", "trousers"), piece("Teal Dress", "one_piece", "dress"),
  piece("White Sneakers", "shoes", "sneakers"),
];
const day = { occasion: "everyday", weather: "mild" } as const;
const has = (ids: string[], ...names: string[]) => names.every((n) => ids.includes(n));

test("doesn't suggest what was turned down, whatever the shoes", () => {
  const [best] = topPicks(closet, day, 1);
  const main = best.ids.filter((id) => !/Sneakers/.test(id));
  const taste = learn(closet, { liked: [main], disliked: [main] });
  for (const { ids } of topPicks(closet, { ...day, taste }, 12)) assert.ok(!has(ids, ...main), ids.join());
  const noDress = learn(closet, { liked: [], disliked: [["Teal Dress", "White Sneakers"]] });
  assert.ok(!topPicks(closet, { ...day, taste: noDress }, 12).some(({ ids }) => ids.includes("Teal Dress")));
});

test("leans towards what was liked, without repeating only that", () => {
  const picks = topPicks(closet, day, 6);
  const later = picks[2].ids;
  const rank = (list: { ids: string[] }[]) => list.findIndex((p) => has(p.ids, ...later));
  const liked = topPicks(closet, { ...day, taste: learn(closet, { liked: [later, later, later], disliked: [] }) }, 6);
  assert.ok(rank(liked) < rank(picks) && rank(liked) >= 0);
  assert.ok(liked.length >= 4);
});

test("ignores clothes that have gone", () => {
  assert.equal(learn(closet, { liked: [["gone", "also gone"], []], disliked: [["gone"]] }).pairs.size, 0);
});

test("keeps its word when there's next to nothing else", () => {
  const few = [piece("White T-Shirt", "top", "t-shirt"), piece("Blue Jeans", "bottom", "jeans"), piece("White Sneakers", "shoes", "sneakers")];
  const taste = learn(few, { liked: [["White T-Shirt", "Blue Jeans"]], disliked: [["White T-Shirt", "Blue Jeans"]] });
  assert.equal(topPicks(few, day, 3).length, 1);
  assert.deepEqual(topPicks(few, { ...day, taste }, 3), []);
  assert.deepEqual(packFor(few, { weather: "mild", outfits: { everyday: 2 }, taste }).outfits, []);
  assert.deepEqual(waysToWear(few, "Blue Jeans", 3, taste), []);
});

test("turning down a saree with heels leaves the saree with juttis", () => {
  const wardrobe = [piece("Red Saree", "one_piece", "saree"), piece("Gold Heels", "shoes", "heels"), piece("Gold Juttis", "shoes", "juttis")];
  const wedding = { occasion: "wedding", weather: "mild" } as const;
  const taste = learn(wardrobe, { liked: [], disliked: [["Red Saree", "Gold Heels"]] });
  assert.deepEqual(topPicks(wardrobe, { ...wedding, taste }, 5).map((p) => [...p.ids].sort()), [["Gold Juttis", "Red Saree"]]);
  assert.ok(waysToWear(wardrobe, "Red Saree", 3, taste).length > 0);
  assert.ok(waysToWear(wardrobe, "Red Saree", 3, taste).every((w) => !w.ids.includes("Gold Heels")));
});

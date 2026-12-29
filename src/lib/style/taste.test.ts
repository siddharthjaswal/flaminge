import assert from "node:assert/strict";
import { test } from "node:test";
import type { Category } from "../categories.ts";
import { topPicks } from "./picks.ts";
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
  const later = picks[2].ids.filter((id) => !/Sneakers/.test(id));
  const rank = (list: { ids: string[] }[]) => list.findIndex((p) => has(p.ids, ...later));
  const liked = topPicks(closet, { ...day, taste: learn(closet, { liked: [later, later, later], disliked: [] }) }, 6);
  assert.ok(rank(liked) < rank(picks) && rank(liked) >= 0);
  assert.ok(liked.length >= 4);
});

test("ignores clothes that have gone", () => {
  assert.equal(learn(closet, { liked: [["gone", "also gone"], []], disliked: [["gone"]] }).pairs.size, 0);
});

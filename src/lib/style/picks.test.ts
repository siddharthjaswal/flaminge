import assert from "node:assert/strict";
import { test } from "node:test";
import type { Category } from "../categories.ts";
import { topPicks } from "./picks.ts";
import type { StylePiece } from "./score.ts";

const piece = (name: string, category: Category, type: string | null = null): StylePiece => ({ id: name, name, category, type, colour: null, swatches: null });
const closet = [
  piece("White Linen Shirt", "top", "shirt"), piece("Orange T-Shirt", "top", "t-shirt"), piece("Ivory Embroidered Kurta", "top", "kurta"), piece("Navy Polo", "top", "polo"),
  piece("Navy Trousers", "bottom", "trousers"), piece("Blue Jeans", "bottom", "jeans"), piece("Hot Pink Shorts", "bottom", "shorts"), piece("Cream Churidar", "bottom", "churidar"),
  piece("Black Blazer", "outerwear", "blazer"), piece("Olive Puffer Jacket", "outerwear", "puffer-jacket"),
  piece("White Sneakers", "shoes", "sneakers"), piece("Brown Formal Shoes", "shoes", "formal-shoes"), piece("Gold Juttis", "shoes", "juttis"), piece("Grey Running Shoes", "shoes", "running-shoes"),
];
const first = (...args: Parameters<typeof topPicks>) => topPicks(...args)[0].ids;

test("dresses for where you're going", () => {
  const wedding = first(closet, { occasion: "wedding", weather: "mild" });
  assert.ok(wedding.includes("Ivory Embroidered Kurta") && wedding.includes("Gold Juttis"), wedding.join());
  const work = first(closet, { occasion: "work", weather: "mild" });
  assert.ok(work.includes("Navy Trousers") && !work.includes("White Sneakers") && !work.includes("Grey Running Shoes"), work.join());
  for (const pick of topPicks(closet, { occasion: "work", weather: "hot" }, 3)) assert.ok(!pick.ids.includes("Hot Pink Shorts"), pick.ids.join());
});

test("dresses for the weather", () => {
  assert.ok(first(closet, { occasion: "everyday", weather: "cold" }).some((id) => /Blazer|Puffer/.test(id)));
  for (const pick of topPicks(closet, { occasion: "everyday", weather: "hot" })) assert.ok(!pick.ids.some((id) => /Blazer|Puffer/.test(id)));
});

test("offers variety, each a whole outfit, and never what was already shown", () => {
  const context = { occasion: "everyday", weather: "mild" } as const;
  const picks = topPicks(closet, context, 5);
  assert.ok(picks.length >= 4);
  assert.ok(new Set(picks.map((p) => p.ids[0])).size >= 3, "Too much of the same top");
  for (const { ids, why } of picks) {
    assert.equal(ids.length, new Set(ids).size);
    assert.ok(why.endsWith(".") && why.length < 110, why);
  }
  const more = topPicks(closet, context, 5, picks.map((p) => p.ids));
  assert.ok(more.every((m) => !picks.some((p) => [...p.ids].sort().join() === [...m.ids].sort().join())));
});

test("gives yesterday's shirt a rest", () => {
  const context = { occasion: "work", weather: "mild" } as const;
  const [top] = first(closet, context);
  assert.notEqual(first(closet, { ...context, wornDaysAgo: { [top]: 0 } })[0], top);
});

test("says nothing when there's nothing to say, and stays quick in a big closet", () => {
  assert.deepEqual(topPicks([closet[0]], { occasion: "work", weather: "mild" }), []);
  const big = Array.from({ length: 12 }, (_, i) => closet.map((c) => ({ ...c, id: `${c.id} ${i}` }))).flat();
  const started = performance.now();
  assert.equal(topPicks(big, { occasion: "work", weather: "cold" }).length, 6);
  assert.ok(performance.now() - started < 1500);
});

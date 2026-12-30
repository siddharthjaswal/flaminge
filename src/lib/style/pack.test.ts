import assert from "node:assert/strict";
import { test } from "node:test";
import type { Category } from "../categories.ts";
import { looksFrom } from "./pack.ts";

const piece = (name: string, category: Category, type: string) => ({ id: name, name, category, type, colour: null, swatches: null });
const tops = [piece("White Shirt", "top", "shirt"), piece("Orange T-Shirt", "top", "t-shirt"), piece("Navy Polo", "top", "polo")];
const bottoms = [piece("Blue Jeans", "bottom", "jeans"), piece("Hot Pink Shorts", "bottom", "shorts")];
const shoes = [piece("White Sneakers", "shoes", "sneakers"), piece("Brown Formal Shoes", "shoes", "formal-shoes")];
const mild = { weather: "mild" } as const;

test("uses everything they picked, each look once", () => {
  const picked = [...tops, ...bottoms, ...shoes, piece("Teal Dress", "one_piece", "dress")];
  const looks = looksFrom(picked, mild);
  for (const p of [...tops, ...bottoms, picked.at(-1)!]) assert.ok(looks.some((l) => l.ids.includes(p.id)), `${p.id} was picked but isn't in a look`);
  assert.equal(new Set(looks.map((l) => [...l.ids].sort().join())).size, looks.length);
  assert.ok(looks.length <= 12 && looks.every((l) => l.occasion));
});

test("works with only tops, which is no reason to send someone shopping", () => {
  const looks = looksFrom([...tops, ...shoes], mild);
  assert.deepEqual(looks.map((l) => l.ids[0]).sort(), tops.map((t) => t.id).sort());
  assert.ok(looks.every((l) => l.ids.length === 2 && l.occasion === null), "Each top with a pair of shoes");
  assert.equal(looksFrom(tops, mild).length, 3);
  assert.deepEqual(looksFrom(shoes, mild), []);
  assert.deepEqual(looksFrom([], mild), []);
});

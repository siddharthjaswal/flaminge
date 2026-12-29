import assert from "node:assert/strict";
import { test } from "node:test";
import { guessType, TYPES, typesFor } from "./clothing-types.ts";

test("tells close kinds apart from a shop's own wording", () => {
  for (const [name, id] of [
    ["OVERSIZED TEE", "oversized-t-shirt"],
    ["Dark green t-shirt", "t-shirt"],
    ["Collar Shirt", "shirt"],
    ["Transition Polo Black", "polo"],
    ["Polo T-Shirt for Men", "polo"],
    ["Full Sleeve Tee", "long-sleeve-t-shirt"],
    ["Belted Shirt Dress", "dress"],
    ["Oxford Shirt", "shirt"],
    ["Trucker Jacket in Denim", "denim-jacket"],
    ["Cotton Kurta Set with Dupatta", "kurta-set"],
    ["Rubber Chappal", "slippers"],
    ["Classic Crocs", "clogs"],
    ["Kolhapuri Chappal", "kolhapuris"],
    ["Aviator Shades", "sunglasses"],
    ["Leather Sling Bag", "crossbody-bag"],
    ["Belted Trench Coat", "trench-coat"],
    ["Bag", "handbag"],
    ["Tie-Dye T-Shirt", "t-shirt"],
    ["Gift card", null],
  ] as const)
    assert.equal(guessType(name)?.id ?? null, id, name);
});

test("offers only what fits, but never hides what's already chosen", () => {
  const ids = (...args: Parameters<typeof typesFor>) => typesFor(...args).map((t) => t.id);
  assert.ok(!ids("bottom", "men").includes("skirt"));
  assert.ok(ids("bottom", "women").includes("skirt") && ids("bottom", null).includes("skirt"));
  assert.ok(ids("bottom", "men", "skirt").includes("skirt"));
  assert.equal(new Set(TYPES.map((t) => t.id)).size, TYPES.length);
});

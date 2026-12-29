import assert from "node:assert/strict";
import { test } from "node:test";
import { coversYou, outfitProblem, outfitsFrom, toggle } from "./outfit.ts";

test("an outfit has one of each kind, and a one-piece stands in for top and bottom", () => {
  assert.equal(outfitProblem(["top", "bottom", "shoes", "outerwear"]), null);
  assert.equal(outfitProblem(["one_piece", "shoes"]), null);
  assert.ok(outfitProblem([]));
  assert.ok(outfitProblem(["top", "top"]));
  assert.ok(outfitProblem(["one_piece", "bottom"]));
});

test("a top alone isn't enough to leave the house in", () => {
  assert.equal(coversYou(["top", "bottom"]), true);
  assert.equal(coversYou(["one_piece"]), true);
  assert.equal(coversYou(["top", "shoes", "outerwear"]), false);
  assert.equal(coversYou([]), false);
});

test("accessories come in numbers, but not alone and not in heaps", () => {
  assert.equal(outfitProblem(["top", "bottom", "accessory", "accessory"]), null);
  assert.ok(outfitProblem(["accessory"]));
  assert.ok(outfitProblem(["top", "accessory", "accessory", "accessory", "accessory"]));
});

test("picking a piece takes off whatever it replaces", () => {
  const owned = (["top", "top", "bottom", "one_piece", "accessory", "accessory", "accessory", "accessory"] as const).map((category, i) => ({ id: `${i}`, category }));
  const pick = (...ids: string[]) => ids.reduce<string[]>((chosen, id) => toggle(owned, chosen, id), []);
  assert.deepEqual(pick("0", "2", "1"), ["2", "1"]);
  assert.deepEqual(pick("0", "2", "3"), ["3"]);
  assert.deepEqual(pick("3", "0"), ["0"]);
  assert.deepEqual(pick("0", "0"), []);
  assert.deepEqual(pick("0", "4", "5", "6", "7"), ["0", "5", "6", "7"]);
});

test("a pile of clothes makes every outfit it can", () => {
  const pile = (...ids: string[]) => ids.map((id) => ({ id, category: ({ t: "top", b: "bottom", d: "one_piece", l: "outerwear", s: "shoes", a: "accessory" } as const)[id[0] as "t"] }));
  assert.deepEqual(outfitsFrom(pile("t1", "b1", "s1", "a1")), [["t1", "b1", "s1", "a1"]]);
  assert.deepEqual(outfitsFrom(pile("t1", "t2", "b1", "a1")), [["t1", "b1", "a1"], ["t2", "b1", "a1"]]);
  assert.deepEqual(outfitsFrom(pile("t1", "b1", "d1", "s1")), [["t1", "b1", "s1"], ["d1", "s1"]]);
  assert.equal(outfitsFrom(pile("t1", "t2", "b1", "b2", "s1", "s2")).length, 8);
  assert.deepEqual(outfitsFrom(pile("s1")), [["s1"]]);
  for (const outfit of outfitsFrom(pile("t1", "t2", "b1", "d1", "l1", "s1"))) {
    assert.equal(outfitProblem(outfit.map((id) => pile(id)[0].category)), null);
  }
});

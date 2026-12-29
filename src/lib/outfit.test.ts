import assert from "node:assert/strict";
import { test } from "node:test";
import { coversYou, outfitProblem, toggle } from "./outfit.ts";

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

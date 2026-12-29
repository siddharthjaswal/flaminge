import assert from "node:assert/strict";
import { test } from "node:test";
import { coversYou, outfitProblem } from "./outfit.ts";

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

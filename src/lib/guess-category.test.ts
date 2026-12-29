import assert from "node:assert/strict";
import { test } from "node:test";
import { guessCategory } from "./guess-category.ts";

test("guesses from real-looking product names", () => {
  assert.equal(guessCategory("Unisex Crew Neck T-Shirt | UNIQLO US"), "top");
  assert.equal(guessCategory("Belted Shirt Dress"), "one_piece");
  assert.equal(guessCategory("Banarasi Silk Saree with Blouse"), "one_piece");
  assert.equal(guessCategory("Oversized Denim Jacket"), "outerwear");
  assert.equal(guessCategory("Slim Fit Jeans"), "bottom");
  assert.equal(guessCategory("Dress Shoes"), "shoes");
});

test("says nothing rather than guess wildly", () => {
  assert.equal(guessCategory("Gift card"), null);
  assert.equal(guessCategory("Stopwatch"), null);
});

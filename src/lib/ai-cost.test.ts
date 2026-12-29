import assert from "node:assert/strict";
import { test } from "node:test";
import { aiCost } from "./ai-cost.ts";

test("a picture costs what Google charges for it", () => {
  assert.equal(aiCost("gemini-nano-banana-3", { total_input_tokens: 0, total_output_tokens: 1120 }), 33_600);
  // The photos it looks at and the thinking it does cost extra, but not at the price of a picture.
  const tryOn = { total_input_tokens: 4800, total_output_tokens: 1120, total_thought_tokens: 800 };
  assert.equal(aiCost("gemini-nano-banana-3", tryOn), 33_600 + 7_200 + 6_000);
});

test("the stylist's price doubles in 2027", () => {
  const usage = { total_input_tokens: 1000, total_output_tokens: 100, total_thought_tokens: 100 };
  assert.equal(aiCost("gemini-3.8-flash", usage, new Date("2026-12-31T23:00:00Z")), 1500);
  assert.equal(aiCost("gemini-3.8-flash", usage, new Date("2027-01-01T00:00:00Z")), 3000);
});

test("doesn't make up a price", () => {
  assert.equal(aiCost("something-new", { total_output_tokens: 1120 }), 0);
  assert.equal(aiCost("gemini-3.8-flash", undefined), 0);
});

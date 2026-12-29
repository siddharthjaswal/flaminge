import assert from "node:assert/strict";
import { test } from "node:test";
import { matches } from "./find.ts";

const shirt = { name: "Camp shirt", note: "Uniqlo, teal, size M", category: "top" } as const;

test("finds a piece by any mix of its words, however they're typed", () => {
  for (const typed of ["", "  ", "teal", "SHIRT uni", "camp, teal", "tops", "size m"]) assert.ok(matches(shirt, typed), typed);
  assert.ok(matches({ name: "Rosé skirt", note: "", category: "bottom" }, "rose"));
});

test("leaves out what doesn't match", () => {
  for (const typed of ["blue", "teal trousers", "hirt"]) assert.equal(matches(shirt, typed), false, typed);
});

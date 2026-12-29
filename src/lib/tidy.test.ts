import assert from "node:assert/strict";
import { test } from "node:test";
import { respell, saysLittle, tidyBrand, tidySize, titleCase } from "./tidy.ts";

test("names read the same way however the shop wrote them", () => {
  for (const [from, to] of [
    ["OVERSIZED TEE", "Oversized Tee"],
    ["Dark green t-shirt", "Dark Green T-Shirt"],
    ["  navy   and white STRIPED top ", "Navy and White Striped Top"],
    ["NYC hoodie", "NYC Hoodie"],
    ["levi's 501 jeans", "Levi's 501 Jeans"],
    ["McQueen blazer", "McQueen Blazer"],
    ["rosé/ivory kurta", "Rosé/Ivory Kurta"],
    ["", ""],
  ])
    assert.equal(titleCase(from), to);
  assert.equal(titleCase(titleCase("OVERSIZED TEE")), "Oversized Tee");
});

test("the AI may add spaces to a brand but never change it", () => {
  assert.equal(respell("Theminimalcloset", "The Minimal Closet"), "The Minimal Closet");
  assert.equal(respell("Theminimalcloset", "Minimalist"), "Theminimalcloset");
  assert.equal(respell("UNIQLO", null), "Uniqlo");
  assert.equal(tidyBrand("H&M"), "H&M");
});

test("sizes come out one way", () => {
  for (const [from, to] of [["medium", "M"], ["Size m", "M"], ["x-large", "XL"], ["2XL", "XXL"], ["free size", "One Size"], ["uk8", "UK 8"], ["US 9.5", "US 9.5"], ['32"', "32"], ["38 regular", "38 regular"]])
    assert.equal(tidySize(from), to);
});

test("knows a name that could be anything", () => {
  for (const name of ["T-Shirt", "Collar Shirt", "OVERSIZED TEE", "Men's Polo Shirt"]) assert.ok(saysLittle(name), name);
  for (const name of ["Dark green t-shirt", "Linen Shirt", "Camp Shirt"]) assert.equal(saysLittle(name), false, name);
});

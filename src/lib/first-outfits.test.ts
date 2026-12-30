import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { FIRST_OUTFITS, firstOutfit, outfitPicture } from "./first-outfits.ts";

test("every first outfit has its picture, and there are as many for men as for women", () => {
  for (const { id } of FIRST_OUTFITS) assert.ok(existsSync(new URL(`../../public${outfitPicture(id)}`, import.meta.url)), id);
  const women = FIRST_OUTFITS.filter((o) => o.for === "women").length;
  assert.equal(women * 2, FIRST_OUTFITS.length);
  // The first four, seen before anyone says who they dress as, have two of each.
  assert.equal(FIRST_OUTFITS.slice(0, 4).filter((o) => o.for === "women").length, 2);
});

test("only takes outfits it knows", () => {
  assert.equal(firstOutfit("w-work")?.name, "Teal shirt and cream trousers");
  for (const other of ["../../etc/passwd", "", null, undefined, 3]) assert.equal(firstOutfit(other), null);
});

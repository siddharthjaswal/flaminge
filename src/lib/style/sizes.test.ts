import assert from "node:assert/strict";
import { test } from "node:test";
import { adviseSize, NO_BODY, plausible, shoeSize, sizeFromBody, type Measured } from "./sizes.ts";

const him: Measured = { ...NO_BODY, height: 178, chest: 98, waist: 84, foot: 26.5, section: "men", fit: "regular" };
const her: Measured = { ...NO_BODY, height: 165, chest: 86, waist: 68, hips: 100, foot: 24, section: "women", fit: "regular" };

test("measurements become sizes", () => {
  assert.equal(sizeFromBody(him, "top"), "M");
  assert.equal(sizeFromBody(him, "bottom"), "34");
  assert.equal(sizeFromBody({ ...him, waist: 81 }, "bottom"), "32");
  assert.equal(sizeFromBody(him, "shoes"), "UK 8");
  assert.equal(sizeFromBody(her, "top"), "S");
  assert.equal(sizeFromBody(her, "bottom"), "M", "The hips have to fit too");
  assert.equal(sizeFromBody(her, "one_piece"), "M");
  assert.equal(sizeFromBody({ ...him, fit: "loose" }, "top"), "L");
  assert.equal(sizeFromBody({ ...him, chest: null }, "top"), null);
  assert.deepEqual(shoeSize(26.5), { uk: "UK 8", usMen: "US 9", usWomen: "US 10", eu: "EU 42" });
});

test("what someone already wears beats the tape measure, and the same brand beats that", () => {
  const top = (size: string, brand: string | null = null) => ({ category: "top" as const, brand, size });
  const item = { category: "top" as const, brand: "Zara" };
  assert.deepEqual(adviseSize(item, [top("L", "zara"), top("M"), top("M"), top("M")], him), { size: "L", why: "You have one from Zara in this size" });
  assert.equal(adviseSize(item, [top("L", "Uniqlo"), top("L")], him)!.why, "Your usual size");
  assert.deepEqual(adviseSize(item, [top("L"), top("S")], him), { size: "M", why: "From your measurements" });
  assert.equal(adviseSize(item, [], null), null);
});

test("catches slips of the tape", () => {
  assert.ok(plausible("height", 178) && !plausible("height", 70) && !plausible("waist", 32));
});

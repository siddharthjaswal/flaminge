import assert from "node:assert/strict";
import { test } from "node:test";
import { familyOf, harmony, isPatterned, swatchesFromPixels, swatchesFromWords } from "./colour.ts";

test("names colours the way people do", () => {
  for (const [hex, family] of [
    ["#0c0c0c", "black"], ["#fdfdfd", "white"], ["#8b8d90", "grey"], ["#e9dcc0", "beige"], ["#6b4530", "brown"], ["#1d2a4d", "navy"],
    ["#c4252d", "red"], ["#ec7a24", "orange"], ["#f2cf3d", "yellow"], ["#2f7d46", "green"], ["#17707a", "teal"], ["#2f6fc4", "blue"],
    ["#6d3a99", "purple"], ["#ee8fb4", "pink"], ["#c99a2a", "yellow"], ["#6a1f2c", "red"], ["#c39a6b", "beige"], ["#dcdbda", "white"], ["#dfd8cb", "beige"], ["#c98588", "pink"], ["#522c3d", "purple"], ["#bd8f55", "beige"], ["#6b6b34", "green"],
  ] as const)
    assert.equal(familyOf(hex), family, hex);
});

test("reads colours from a shop's words", () => {
  const families = (text: string) => swatchesFromWords(text).map((s) => familyOf(s.hex));
  assert.deepEqual(families("Navy and White"), ["navy", "white"]);
  assert.deepEqual(families("Dark Green T-Shirt"), ["green"]);
  assert.deepEqual(families("Hot Pink Dress"), ["pink"]);
  assert.deepEqual(families("Tanned"), []);
});

function picture(...stripes: [number, number, number][]) {
  const out = new Uint8Array(4 * 1200);
  for (let i = 0; i < 1200; i++) out.set([...stripes[i % stripes.length].map((v) => v + ((i * 7) % 11) - 5), i % 13 ? 255 : 0], i * 4);
  return out;
}

test("sees the colours in a picture, and doesn't take a crease for another one", () => {
  const plain = swatchesFromPixels(picture([30, 90, 100], [30, 90, 100], [22, 78, 88]));
  assert.equal(plain.length, 1);
  assert.equal(familyOf(plain[0].hex), "teal");
  const striped = swatchesFromPixels(picture([240, 240, 240], [25, 35, 70]));
  assert.deepEqual(new Set(striped.map((s) => familyOf(s.hex))), new Set(["white", "navy"]));
  assert.ok(isPatterned(striped) && !isPatterned(plain));
  assert.deepEqual(swatchesFromPixels(new Uint8Array(400)), []);
});

test("knows what goes together", () => {
  const score = (a: string, b: string) => harmony(a, b).score;
  const [navy, white, red, green, orange, pink, teal, cream] = ["#1d2a4d", "#fafafa", "#c4252d", "#2f7d46", "#ec7a24", "#e93b8e", "#17707a", "#f1e6cf"];
  assert.ok(score(navy, white) > 0.9 && score(teal, cream) > 0.9);
  assert.ok(score(green, pink) > score(green, orange) || score(orange, pink) < 0.75);
  assert.equal(harmony(pink, "#b6d53c").score < score(pink, navy), true);
  assert.equal(harmony("#161616", navy).why, "flat");
  assert.equal(score(red, green), score(green, red));
});

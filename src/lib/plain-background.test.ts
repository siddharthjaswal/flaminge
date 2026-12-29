import assert from "node:assert/strict";
import { test } from "node:test";
import { clearPlainBackground } from "./plain-background.ts";

const SIZE = 60;
type Colour = [number, number, number];
function photo(backdrop: Colour, draw: (x: number, y: number) => Colour | null) {
  const data = new Uint8Array(SIZE * SIZE * 3);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data.set(draw(x, y) ?? backdrop, (y * SIZE + x) * 3);
  return { data, width: SIZE, height: SIZE };
}
const inside = (x: number, y: number, from = 15, to = 44) => x >= from && x <= to && y >= from && y <= to;
const alpha = (out: Uint8Array, x: number, y: number) => out[(y * SIZE + x) * 4 + 3];

test("clears a plain backdrop and leaves the piece, white buttons and all", () => {
  const out = clearPlainBackground(photo([250, 250, 250], (x, y) => (inside(x, y, 28, 31) ? [250, 250, 250] : inside(x, y) ? [30, 60, 120] : null)));
  assert.ok(out);
  assert.equal(alpha(out, 2, 2), 0);
  assert.equal(alpha(out, 20, 20), 255);
  assert.equal(alpha(out, 30, 30), 255, "The button went with the backdrop");
});

test("takes a soft shadow away with the backdrop", () => {
  const out = clearPlainBackground(photo([240, 240, 240], (x, y) => (inside(x, y) ? [150, 30, 30] : y > 44 && y < 55 && x > 14 && x < 45 ? [220 + (y - 45) * 2, 220 + (y - 45) * 2, 220 + (y - 45) * 2] : null)));
  assert.ok(out);
  assert.equal(alpha(out, 30, 50), 0);
});

test("leaves busy backdrops and cropped pieces to the AI", () => {
  assert.equal(clearPlainBackground(photo([200, 180, 150], (x, y) => ((x + y) % 9 < 4 ? [90, 110, 60] : null))), null);
  assert.equal(clearPlainBackground(photo([250, 250, 250], (x) => (x > 20 && x < 40 ? [30, 60, 120] : null))), null);
});

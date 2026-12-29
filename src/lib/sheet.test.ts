import assert from "node:assert/strict";
import { test } from "node:test";
import { figures, quarters, type Box } from "./sheet.ts";

const SIZE = 100;
function sheet(...pieces: Box[]) {
  const alpha = new Uint8Array(SIZE * SIZE);
  for (const p of pieces)
    for (let y = p.top; y < p.top + p.height; y++) alpha.fill(255, y * SIZE + p.left, y * SIZE + p.left + p.width);
  return alpha;
}
const piece = (left: number, top: number, width = 30, height = 30): Box => ({ left, top, width, height });

test("cuts around pieces that stray over the middle, separately in each row", () => {
  const boxes = quarters(sheet(piece(5, 5, 48), piece(60, 5), piece(5, 60), piece(46, 60, 40)), SIZE, SIZE);
  assert.ok(boxes);
  const [topLeft, topRight, bottomLeft, bottomRight] = boxes;
  assert.ok(topLeft.width >= 53 && topRight.left <= 60);
  assert.ok(bottomLeft.width >= 35 && bottomRight.left <= 46);
  assert.equal(topLeft.width + topRight.width, SIZE);
  assert.equal(topLeft.height + bottomLeft.height, SIZE);
});

test("refuses to slice through a piece", () => {
  assert.equal(quarters(sheet(piece(5, 5, 90), piece(5, 60), piece(60, 60)), SIZE, SIZE), null);
  assert.equal(quarters(sheet(piece(5, 5, 30, 90), piece(60, 5)), SIZE, SIZE), null);
});

test("finds figures standing side by side, wherever they stand", () => {
  const people = [piece(2, 10, 15, 80), piece(20, 12, 20, 80), piece(48, 40, 25, 50), piece(76, 10, 20, 80)];
  assert.deepEqual(figures(sheet(...people), SIZE, SIZE, 4), people);
});

test("won't guess when two figures touch or one is missing", () => {
  assert.equal(figures(sheet(piece(2, 10, 20, 80), piece(22, 10, 20, 80), piece(60, 10, 20, 80)), SIZE, SIZE, 3), null);
  assert.equal(figures(sheet(piece(2, 10, 20, 80)), SIZE, SIZE, 2), null);
  assert.equal(figures(sheet(), SIZE, SIZE, 1), null);
});

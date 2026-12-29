import assert from "node:assert/strict";
import { test } from "node:test";
import { hidden, place, readBody, type Mask } from "./dress.ts";

/** Draws rectangles, given as [left, top, right, bottom]. */
function draw(width: number, height: number, boxes: number[][]): Mask {
  const alpha = new Uint8Array(width * height);
  for (const [l, t, r, b] of boxes) for (let y = t; y < b; y++) alpha.fill(255, y * width + l, y * width + r);
  return { width, height, alpha };
}
const head = [90, 0, 110, 50];
const body = [70, 68, 130, 200];
const shoulders = [55, 68, 145, 100];
const person = draw(200, 400, [head, [95, 50, 105, 68], shoulders, body, [55, 70, 66, 210], [134, 70, 145, 210], [72, 200, 95, 400], [105, 200, 128, 400]]);
const tee = draw(100, 100, [[20, 0, 80, 100], [0, 5, 100, 35]]);
const jeans = draw(60, 150, [[5, 0, 55, 40], [5, 40, 27, 150], [33, 40, 55, 150]]);
const middleOf = (s: { left: number; width: number }) => s.left + s.width / 2;

test("reads someone standing, and nothing else", () => {
  const read = readBody(person)!;
  assert.ok(Math.abs(read.centre - 100) < 2 && read.neck > 45 && read.neck < 80 && read.waist > 140 && read.waist < 180);
  assert.equal(readBody(draw(200, 400, [])), null);
  assert.equal(readBody(draw(200, 200, [[20, 20, 180, 190]])), null, "Sitting, or cropped at the waist");
});

test("puts clothes where they're worn", () => {
  const read = readBody(person)!;
  const top = place(read, person, { mask: tee, category: "top", type: "tee" })!;
  const legs = place(read, person, { mask: jeans, category: "bottom", type: "jeans" })!;
  const shorts = place(read, person, { mask: jeans, category: "bottom", type: "shorts" })!;
  for (const spot of [top, legs]) assert.ok(Math.abs(middleOf(spot) - 0.5) < 0.03, "Off to one side");
  assert.ok(top.top > 0.1 && top.top < 0.2 && top.top + top.height > 0.35 && top.top + top.height < 0.65);
  assert.ok(legs.top > 0.35 && legs.top + legs.height > 0.9 && legs.top + legs.height <= 1);
  assert.ok(shorts.height < legs.height);
  assert.ok(place(read, person, { mask: tee, category: "top", type: "tee", under: true })!.width < top.width);
  assert.equal(place(read, person, { mask: tee, category: "accessory", type: "watch" }), null);
});

test("hides your own trousers under new ones, but not under a skirt", () => {
  const read = readBody(person)!;
  assert.ok(hidden(read, person, [{ category: "bottom", type: "jeans" }]));
  assert.equal(hidden(read, person, [{ category: "bottom", type: "skirt" }]), null);
  assert.equal(hidden(read, person, [{ category: "top", type: "tee" }]), null);
});

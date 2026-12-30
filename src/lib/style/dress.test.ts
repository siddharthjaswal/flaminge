import assert from "node:assert/strict";
import { test } from "node:test";
import { canLay, hidden, place, readBody, rubOutCollar, type Mask } from "./dress.ts";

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
  const [top] = place(read, person, { mask: tee, category: "top", type: "tee" });
  const [legs] = place(read, person, { mask: jeans, category: "bottom", type: "jeans" });
  const [shorts] = place(read, person, { mask: jeans, category: "bottom", type: "shorts" });
  for (const spot of [top, legs]) assert.ok(Math.abs(middleOf(spot) - 0.5) < 0.03, "Off to one side");
  assert.ok(top.top > 0.1 && top.top < 0.2 && top.top + top.height > 0.35 && top.top + top.height < 0.65);
  assert.ok(legs.top > 0.35 && legs.top + legs.height > 0.9 && legs.top + legs.height <= 1);
  assert.ok(shorts.height < legs.height);
  assert.ok(place(read, person, { mask: tee, category: "top", type: "tee", under: true })[0].width < top.width);
  assert.deepEqual(place(read, person, { mask: tee, category: "accessory", type: "watch" }), []);
  const [bag] = place(read, person, { mask: draw(80, 90, [[0, 0, 80, 90]]), category: "accessory", type: "handbag" });
  assert.ok(middleOf(bag) > 0.6 && bag.top > 0.4, "A bag in the hand");
  const [left, right] = place(read, person, { mask: draw(100, 80, [[5, 0, 45, 80], [55, 0, 95, 80]]), category: "shoes", type: "sneakers" });
  assert.ok(Math.abs(middleOf(left) - 83.5 / 200) < 0.02 && Math.abs(middleOf(right) - 116.5 / 200) < 0.02, "A shoe for each foot");
});

test("hides your own trousers under new ones, and leaves your legs below a skirt", () => {
  const read = readBody(person)!;
  const end = (type: string, hem: number) => Math.max(...hidden(read, person, [{ category: "bottom", type }], hem).map((s) => s.top + s.height));
  assert.ok(end("jeans", 0.95) > 0.9 && Math.abs(end("skirt", 0.7) - 0.69) < 0.01);
  assert.deepEqual(hidden(read, person, [{ category: "top", type: "tee" }], 0), []);
});

test("rubs out your own collar, but not your hair", () => {
  const read = readBody(person)!;
  const pixels = new Uint8Array(200 * 400 * 4);
  person.alpha.forEach((a, i) => pixels.set([90, 140, 200, a], i * 4));
  const hair = (75 * 200 + 85) * 4;
  pixels.set([60, 35, 20, 255], hair);
  rubOutCollar(pixels, 200, 400, read, person);
  assert.equal(pixels[(75 * 200 + 110) * 4 + 3], 0);
  assert.equal(pixels[hair + 3], 255);
  assert.equal(pixels[(150 * 200 + 100) * 4 + 3], 255, "Only the collar goes");
});

test("leaves draped clothes to the real try-on", () => {
  assert.equal(canLay([{ category: "one_piece", type: "saree" }]), false);
  assert.equal(canLay([{ category: "one_piece", type: "lehenga" }, { category: "outerwear", type: "dupatta" }]), true);
  const read = readBody(person)!;
  assert.deepEqual(place(read, person, { mask: tee, category: "outerwear", type: "dupatta" }), []);
});

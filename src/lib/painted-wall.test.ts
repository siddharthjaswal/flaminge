import assert from "node:assert/strict";
import { test } from "node:test";
import { clearWall, pickWall, WALLS } from "./painted-wall.ts";

const SIZE = 120;
type Colour = [number, number, number];
const colour = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Colour;
const TURQUOISE = colour(WALLS[0].hex);
function photo(draw: (x: number, y: number) => Colour) {
  const data = new Uint8Array(SIZE * SIZE * 3);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data.set(draw(x, y), (y * SIZE + x) * 3);
  return { data, width: SIZE, height: SIZE };
}
const body = (x: number, y: number) => x >= 35 && x < 85 && y >= 15 && y < 105;
const at = (out: Uint8Array, x: number, y: number) => [...out.subarray((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)];

test("clears the wall and the gap under an arm, and keeps the person's own colour", () => {
  const gap = (x: number, y: number) => x >= 42 && x < 50 && y >= 40 && y < 60;
  const out = clearWall(photo((x, y) => (body(x, y) && !gap(x, y) ? [150, 30, 40] : TURQUOISE)));
  assert.ok(out);
  assert.equal(at(out, 5, 5)[3], 0);
  assert.equal(at(out, 46, 50)[3], 0, "The gap is still there");
  assert.deepEqual(at(out, 65, 60), [150, 30, 40, 255]);
});

test("follows a wall that gets darker, as it often does", () => {
  const shaded = (y: number) => TURQUOISE.map((c) => Math.round(c * (1 - (y / SIZE) * 0.2))) as Colour;
  const out = clearWall(photo((x, y) => (body(x, y) ? [40, 40, 45] : shaded(y))));
  assert.ok(out);
  assert.equal(at(out, 5, SIZE - 5)[3], 0);
  assert.equal(at(out, 60, 60)[3], 255);
});

test("follows studio light that makes the wall stronger on one side", () => {
  // As painted by Meta once, from the left side to the right.
  const mix = (x: number) => [146, 218, 223].map((c, i) => Math.round(c + ([86, 189, 191][i] - c) * (x / SIZE))) as Colour;
  const out = clearWall(photo((x, y) => (body(x, y) ? [150, 30, 40] : mix(x))));
  assert.ok(out);
  assert.equal(at(out, SIZE - 3, 60)[3], 0);
  assert.equal(at(out, 60, 60)[3], 255);
});

test("leaves no wall colour in loose hair", () => {
  // Every other pixel along one side is half hair, half wall.
  const strand: Colour = [90, 122, 128];
  const out = clearWall(photo((x, y) => (body(x, y) ? [25, 22, 20] : x >= 85 && x < 89 && y > 20 && y < 60 && (x + y) % 2 ? strand : TURQUOISE)));
  assert.ok(out);
  for (let y = 25; y < 55; y++) {
    for (let x = 84; x < 90; x++) {
      const [r, , b, a] = at(out, x, y);
      assert.ok(a < 60 || b - r < 25, `Turquoise at ${x}, ${y}`);
    }
  }
});

test("a pale blue shirt stays whole even on turquoise", () => {
  const shirt: Colour = [160, 185, 228];
  const out = clearWall(photo((x, y) => (body(x, y) ? shirt : TURQUOISE)));
  assert.ok(out);
  let kept = 0;
  for (let y = 18; y < 102; y++) for (let x = 38; x < 82; x++) if (at(out, x, y)[3] > 200) kept++;
  assert.equal(kept, 84 * 44);
});

test("skin keeps its colour at the edges", () => {
  const skin: Colour = [190, 120, 100];
  const shorts = (y: number) => y > 60;
  const out = clearWall(photo((x, y) => (!body(x, y) ? colour(WALLS[2].hex) : shorts(y) && x > 44 && x < 76 ? [30, 40, 80] : skin)));
  assert.ok(out);
  for (let y = 65; y < 100; y++) for (let x = 38; x < 44; x++) assert.deepEqual(at(out, x, y), [...skin, 255], `Changed at ${x}, ${y}`);
});

test("says no when the background isn't one colour", () => {
  assert.equal(clearWall(photo((x, y) => ((x >> 3) % 2 === (y >> 3) % 2 ? [60, 90, 40] : [200, 180, 150]))), null);
  // A studio wall that turns dark on one side can't be told from a person.
  assert.equal(clearWall(photo((x, y) => (body(x, y) ? [40, 40, 45] : x > 100 && y > 50 ? [40, 90, 95] : TURQUOISE))), null);
});

test("picks a wall that isn't the colour of the clothes", () => {
  const plain = (c: Colour) => photo(() => c);
  assert.equal(pickWall([plain([120, 30, 40])]), WALLS[0]);
  assert.notEqual(pickWall([plain([160, 185, 228])]), WALLS[0], "Pale blue on turquoise");
  assert.equal(pickWall([plain([160, 185, 228]), plain([200, 170, 130])]).name, "light lime green", "Pale blue with khaki");
  assert.equal(pickWall([plain([150, 205, 215]), plain([190, 225, 120])]).name, "soft violet", "Turquoise and lime together");
  assert.notEqual(pickWall([plain([25, 105, 125])]), WALLS[0], "Teal on turquoise");
});

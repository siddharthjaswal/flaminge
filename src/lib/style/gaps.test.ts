import assert from "node:assert/strict";
import { test } from "node:test";
import type { Category } from "../categories.ts";
import { gaps, nearlyOwned } from "./gaps.ts";
import { palette } from "./palette.ts";
import type { StylePiece } from "./score.ts";

const piece = (name: string, category: Category, type: string): StylePiece => ({ id: name, name, category, type, colour: null, swatches: null });
const closet = [
  piece("Red Shirt", "top", "shirt"), piece("Blue T-Shirt", "top", "t-shirt"), piece("White T-Shirt", "top", "t-shirt"), piece("Blue Polo", "top", "polo"),
  piece("Navy Chinos", "bottom", "chinos"), piece("Indigo Jeans", "bottom", "jeans"), piece("White Sneakers", "shoes", "sneakers"),
];

test("spots a missing colour that suits the rest", () => {
  const fresh = gaps(closet, "men").at(-1)!;
  assert.match(fresh.why, /^You have (red|blue) and (red|blue) but no (yellow|green|teal|orange|pink|purple)\. It goes with \d pieces? you own\.$/);
  assert.ok(fresh.goesWith.every((id) => closet.some((c) => c.id === id)));
});

test("never suggests what they have, and spreads out what it does suggest", () => {
  const found = gaps(closet, "men");
  assert.equal(found.length, 4);
  assert.ok(!found.some((g) => ["White T-Shirt", "White Sneakers", "Indigo Jeans", "Navy Chinos"].includes(g.name)), found.map((g) => g.name).join());
  assert.ok(new Set(found.map((g) => g.category)).size >= 3);
  assert.ok(!found.some((g) => /Dress|Skirt|Heels|Blouse/.test(g.name)));
});

test("fills the biggest hole first", () => {
  assert.equal(gaps(closet.filter((c) => c.category !== "shoes"), "both")[0].category, "shoes");
  assert.equal(gaps(closet.filter((c) => c.category !== "bottom"), "women")[0].category, "bottom");
  const first = gaps([], "men");
  assert.ok(first.length >= 2 && first.every((g) => /^You have (nothing|no )/.test(g.why)), first.map((g) => g.why).join(" "));
});

test("points out what's nearly the same as something owned", () => {
  const own = (name: string, category: Category, type: string) => nearlyOwned(closet, { ...piece(name, category, type), id: "wish" })?.name;
  assert.equal(own("Slim Indigo Jeans", "bottom", "jeans"), "Indigo Jeans");
  assert.equal(own("Linen White T-Shirt", "top", "t-shirt"), "White T-Shirt");
  assert.equal(own("Black Jeans", "bottom", "jeans"), undefined);
  assert.equal(own("White Shirt", "top", "shirt"), undefined, "Another kind of thing");
  assert.equal(own("Blue Striped T-Shirt", "top", "t-shirt"), undefined, "A pattern is its own thing");
  assert.equal(nearlyOwned(closet, closet[5]), null, "Not itself");
});

test("sorts a closet into its colours", () => {
  const shades = palette(closet);
  assert.equal(shades.reduce((n, s) => n + s.ids.length, 0), closet.length);
  for (let i = 1; i < shades.length; i++) assert.ok(shades[i - 1].ids.length >= shades[i].ids.length);
  assert.deepEqual(shades.find((s) => s.family === "red")!.ids, ["Red Shirt"]);
  assert.deepEqual(palette([]), []);
});

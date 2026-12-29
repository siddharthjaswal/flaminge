import assert from "node:assert/strict";
import { test } from "node:test";
import type { Category } from "../categories.ts";
import { customOf, EVENT_KINDS, takenColours, twins } from "./events.ts";
import { topPicks } from "./picks.ts";

const piece = (name: string, category: Category, type: string) => ({ id: name, name, category, type, colour: null, swatches: null });
const closet = [
  piece("Yellow Kurta", "top", "kurta"), piece("Emerald Kurta", "top", "kurta"), piece("Pink Kurta", "top", "kurta"),
  piece("Cream Churidar", "bottom", "churidar"), piece("Gold Juttis", "shoes", "juttis"),
];
const top = (picks: { ids: string[] }[]) => picks[0].ids[0];

test("knows the customs", () => {
  assert.deepEqual(customOf("Haldi")!.favour[0], "yellow");
  assert.ok(customOf("Mehandi night") && customOf("Reception") && !customOf("Picnic"));
  assert.equal(top(topPicks(closet, { occasion: "festival", weather: "mild", favour: customOf("Haldi")!.favour })), "Yellow Kurta");
  for (const kind of EVENT_KINDS) assert.ok(kind.parts.length > 0 && kind.parts.length <= 8);
});

test("leaves a colour to whoever picked it first", () => {
  const others = [{ id: "1", name: "Maya", pieces: [closet[0], closet[3]] }];
  assert.deepEqual(takenColours(others), ["yellow"]);
  assert.notEqual(top(topPicks(closet, { occasion: "festival", weather: "mild", favour: ["yellow"], avoid: takenColours(others) })), "Yellow Kurta");
  assert.deepEqual(twins([piece("Mustard Saree", "one_piece", "saree")], others), [{ name: "Maya", colour: "yellow" }]);
  assert.deepEqual(twins([closet[1], closet[3]], others), [], "Sharing a cream churidar isn't twinning");
});

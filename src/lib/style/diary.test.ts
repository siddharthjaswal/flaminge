import assert from "node:assert/strict";
import { test } from "node:test";
import type { Category } from "../categories.ts";
import { addDays, addMonths, addPrices, costPerWear, daysBetween, isDay, lastWorn, monthGrid, readPrice, sameDate, timesWorn } from "./diary.ts";
import { packFor } from "./pack.ts";

test("counts days across months, years and clock changes", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(daysBetween("2026-03-28", "2026-03-30"), 2);
  assert.equal(addMonths("2026-12-30", 1), "2027-01-01");
  assert.ok(isDay("2026-02-28") && !isDay("2026-02-30") && !isDay("tomorrow"));
});

test("a month's page starts on a Monday and holds the whole month", () => {
  const weeks = monthGrid("2026-12-30");
  assert.equal(weeks[0][0], "2026-11-30");
  assert.ok(weeks.every((w) => w.length === 7) && weeks.flat().includes("2026-12-31"));
  assert.equal(weeks.length, 5);
});

test("knows what was worn, and leaves plans out of it", () => {
  const entry = (day: string, ...garmentIds: string[]) => ({ id: day, day, garmentIds, lookId: null });
  const entries = [entry("2026-12-20", "a", "b"), entry("2026-12-28", "a"), entry("2027-01-02", "b", "c")];
  assert.deepEqual(lastWorn(entries, "2026-12-30"), { a: 2, b: 10 });
  assert.deepEqual(timesWorn(entries, "2026-12-30"), { a: 2, b: 1 });
});

test("works out what a wear costs", () => {
  assert.deepEqual(readPrice("₹3,499"), { amount: 3499, symbol: "₹" });
  assert.equal(readPrice("from $20 to $30"), null);
  assert.equal(costPerWear("₹3,499", 12), "₹292 a wear");
  assert.equal(costPerWear("$49.50", 4), "$12.38 a wear");
  assert.equal(costPerWear(null, 4), null);
  assert.equal(costPerWear("$20", 0), null);
});

test("adds up an outfit only when every price is known and in the same money", () => {
  assert.equal(addPrices(["₹3,499", "₹1,01,000"]), "₹1,04,499");
  assert.equal(addPrices(["$49.50", "$20"]), "$70");
  assert.equal(addPrices(["₹3,499", null]), null);
  assert.equal(addPrices(["₹3,499", "$20"]), null);
  assert.equal(addPrices(["₹3,499"]), null);
});

test("packs light: more outfits than bags of clothes", () => {
  const piece = (name: string, category: Category, type: string) => ({ id: name, name, category, type, colour: null, swatches: null });
  const closet = [
    ...["White", "Navy", "Olive", "Grey", "Black"].map((c) => piece(`${c} T-Shirt`, "top", "t-shirt")), ...["White", "Blue", "Black"].map((c) => piece(`${c} Shirt`, "top", "shirt")),
    piece("Navy Chinos", "bottom", "chinos"), piece("Blue Jeans", "bottom", "jeans"), piece("Beige Chinos", "bottom", "chinos"), piece("Black Trousers", "bottom", "trousers"),
    ...["White Sneakers", "Black Sneakers"].map((n) => piece(n, "shoes", "sneakers")), piece("Brown Loafers", "shoes", "loafers"),
  ];
  const { outfits, pieceIds } = packFor(closet, { weather: "mild", outfits: { everyday: 4, date: 1 } });
  assert.equal(outfits.length, 5);
  assert.ok(pieceIds.length <= 9, pieceIds.join());
  assert.ok(pieceIds.filter((id) => /Sneakers|Loafers/.test(id)).length <= 2);
  assert.equal(new Set(outfits.map((o) => [...o.ids].sort().join())).size, 5);
});

test("reads prices the way each country writes them", () => {
  for (const [text, amount, symbol] of [["12,99 €", 12.99, "€"], ["1.299,00 €", 1299, "€"], ["€1.299", 1299, "€"], ["₹1,29,999", 129999, "₹"], ["$1,299.50", 1299.5, "$"], ["Rs. 999", 999, "Rs."]] as const)
    assert.deepEqual(readPrice(text), { amount, symbol }, text);
});

test("packs a big closet quickly", () => {
  const kinds = [["top", "shirt"], ["bottom", "jeans"], ["top", "kurta"], ["bottom", "trousers"], ["shoes", "sneakers"], ["outerwear", "jacket"]] as const;
  const names = ["Navy", "White", "Olive", "Black", "Pink", "Cream", "Teal"];
  const many = Array.from({ length: 300 }, (_, i) => ({ id: String(i), name: `${names[i % 7]} ${kinds[i % 6][1]}`, category: kinds[i % 6][0], type: kinds[i % 6][1], colour: null, swatches: null }));
  const started = performance.now();
  const { outfits } = packFor(many, { weather: "mild", outfits: { work: 5, everyday: 5, party: 4 } });
  assert.equal(new Set(outfits.map((o) => [...o.ids].sort().join())).size, 14);
  assert.ok(performance.now() - started < 1500, `${performance.now() - started}`);
});

test("keeps the date from month to month", () => {
  assert.equal(sameDate("2027-01-07", -1), "2026-12-07");
  assert.equal(sameDate("2027-01-31", 1), "2027-02-28");
  assert.equal(sameDate("2026-12-31", 1), "2027-01-31");
});

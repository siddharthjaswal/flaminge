import assert from "node:assert/strict";
import { test } from "node:test";
import type { Category } from "../categories.ts";
import type { Occasion } from "../occasions.ts";
import { emptyDays, isWeekend, planDay, planWeek } from "./week.ts";

const piece = (name: string, category: Category, type: string) => ({ id: name, name, category, type, colour: null, swatches: null });
const pieces = [
  piece("White Shirt", "top", "shirt"), piece("Blue Shirt", "top", "shirt"), piece("Black Polo", "top", "polo"), piece("Grey T-Shirt", "top", "t-shirt"),
  piece("Navy Trousers", "bottom", "trousers"), piece("Beige Chinos", "bottom", "chinos"), piece("Blue Jeans", "bottom", "jeans"),
  piece("Brown Loafers", "shoes", "loafers"), piece("White Sneakers", "shoes", "sneakers"),
];
const today = "2026-12-30"; // A Wednesday.
const entry = (day: string, garmentIds: string[]) => ({ id: day, day, garmentIds, lookId: null });
const occasion = (day: string): Occasion => (isWeekend(day) ? "everyday" : "work");

test("fills only the empty days, a different outfit each", () => {
  const entries = [entry("2026-12-31", ["Black Polo", "Blue Jeans"])];
  const days = emptyDays(today, entries);
  assert.deepEqual(days, ["2026-12-30", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05"]);
  const plan = planWeek(days, occasion, { pieces, weather: "mild", entries });
  assert.equal(plan.length, 6);
  assert.equal(new Set(plan.map((p) => [...p.ids].sort().join())).size, 6);
  for (let i = 1; i < plan.length; i++) {
    const tops = [plan[i - 1], plan[i]].map((p) => p.ids.find((id) => pieces.find((x) => x.id === id)!.category === "top"));
    assert.notEqual(tops[0], tops[1], "The same top two days running");
  }
});

test("swaps one day for something new", () => {
  const closet = { pieces, weather: "mild", entries: [] } as const;
  const plan = planWeek(emptyDays(today, []), occasion, { ...closet, entries: [] });
  const [first, ...others] = plan;
  const swapped = planDay(first.day, "work", { ...closet, entries: [] }, others, [first.ids])!;
  assert.ok(![first, ...others].some((p) => p.ids.join() === swapped.ids.join()));
  // Every swap, all the way round: never yesterday's or tomorrow's top while there's another.
  const second = plan[1];
  const rest = plan.filter((p) => p !== second);
  const beside = [plan[0], plan[2]].flatMap((p) => p.ids).filter((id) => /Shirt|Polo/.test(id));
  for (const not of [[second.ids], [second.ids, plan[0].ids]]) assert.ok(!planDay(second.day, "work", { ...closet, entries: [] }, rest, not)!.ids.some((id) => beside.includes(id)));
  assert.equal(planDay(today, "work", { pieces: [], weather: "mild", entries: [] }, []), null);
});

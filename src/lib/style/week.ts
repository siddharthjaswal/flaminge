import type { Occasion, Weather } from "../occasions.ts";
import { addDays, daysBetween, type Day, type Entry } from "./diary.ts";
import { topPicks } from "./picks.ts";
import type { StylePiece } from "./score.ts";
import type { Taste } from "./taste.ts";

export type Planned = { day: Day; ids: string[] };
type Closet = { pieces: StylePiece[]; weather: Weather; taste?: Taste; /** What's in the diary already, before and after. */ entries: Entry[] };

export const isWeekend = (day: Day) => [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());
/** Today and the six days after it that have nothing in them yet. */
export const emptyDays = (today: Day, entries: Entry[]) =>
  Array.from({ length: 7 }, (_, i) => addDays(today, i)).filter((day) => !entries.some((e) => e.day === day));

/** One day's outfit, resting whatever is worn close to it on either side. Null when nothing suits. */
export function planDay(day: Day, occasion: Occasion, { pieces, weather, taste, entries }: Closet, others: Planned[], not: string[][] = []): Planned | null {
  const near: Record<string, number> = {};
  for (const other of [...entries.map((e) => ({ day: e.day, ids: e.garmentIds })), ...others]) {
    if (other.day === day) continue;
    const apart = Math.abs(daysBetween(other.day, day));
    for (const id of other.ids) near[id] = Math.min(near[id] ?? Infinity, apart);
  }
  const shoes = new Set(pieces.filter((p) => p.category === "shoes" || p.category === "accessory").map((p) => p.id));
  // Shoes don't need a day off. Most people have two pairs.
  const wornDaysAgo = Object.fromEntries(Object.entries(near).filter(([id, days]) => days <= 7 && !shoes.has(id)));
  // The same top two days running gets noticed, so only when there's nothing else.
  const rested = pieces.filter((p) => !(["top", "one_piece"].includes(p.category) && near[p.id] === 1));
  const skip = [...others.map((o) => o.ids), ...not];
  const from = (some: StylePiece[]) => topPicks(some, { occasion, weather, wornDaysAgo, taste }, 1, skip)[0];
  const pick = from(rested) ?? from(pieces);
  return pick ? { day, ids: pick.ids } : null;
}

/** A different outfit for each empty day, or as many as the closet can manage. */
export function planWeek(days: Day[], occasionFor: (day: Day) => Occasion, closet: Closet): Planned[] {
  const plan: Planned[] = [];
  for (const day of days) {
    const next = planDay(day, occasionFor(day), closet, plan);
    if (next) plan.push(next);
  }
  return plan;
}

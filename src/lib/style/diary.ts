/** Days as "2026-12-30", in the person's own time zone, so "today" is their today. */
export type Day = string;
export type Entry = { id: string; day: Day; garmentIds: string[]; lookId: string | null };

const MS = 24 * 60 * 60 * 1000;
export const dayOf = (date: Date): Day =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
/** Noon, so a clock change never tips it into the next day. */
const noon = (day: Day) => new Date(`${day}T12:00:00Z`).getTime();
export const addDays = (day: Day, n: number): Day => new Date(noon(day) + n * MS).toISOString().slice(0, 10);
export const daysBetween = (from: Day, to: Day) => Math.round((noon(to) - noon(from)) / MS);
export const isDay = (text: unknown): text is Day =>
  typeof text === "string" && /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(noon(text)) && addDays(text, 0) === text;

/** The weeks a month's page shows, each from Monday to Sunday. */
export function monthGrid(month: Day): Day[][] {
  const first = `${month.slice(0, 7)}-01`;
  const weekday = (new Date(noon(first)).getUTCDay() + 6) % 7;
  const start = addDays(first, -weekday);
  const weeks: Day[][] = [];
  for (let week = 0; week < 6; week++) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, week * 7 + i));
    if (week && days[0].slice(0, 7) !== month.slice(0, 7)) break;
    weeks.push(days);
  }
  return weeks;
}
export const addMonths = (month: Day, n: number): Day => {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, m - 1 + n, 1, 12));
  return date.toISOString().slice(0, 10);
};

/** The same date in another month, or its last day when that's too short. */
export function sameDate(day: Day, months: number): Day {
  const wanted = addMonths(day, months).slice(0, 8) + day.slice(8);
  const last = addDays(addMonths(day, months + 1), -1);
  return wanted > last ? last : wanted;
}

/** Days since each piece was last worn, for the picks. Plans for later don't count. */
export function lastWorn(entries: Entry[], today: Day): Record<string, number> {
  const last: Record<string, number> = {};
  for (const { day, garmentIds } of entries) {
    const ago = daysBetween(day, today);
    if (ago < 0) continue;
    for (const id of garmentIds) last[id] = Math.min(last[id] ?? Infinity, ago);
  }
  return last;
}

export function timesWorn(entries: Entry[], today: Day): Record<string, number> {
  const times: Record<string, number> = {};
  for (const { day, garmentIds } of entries) if (day <= today) for (const id of garmentIds) times[id] = (times[id] ?? 0) + 1;
  return times;
}

/** "₹3,499 " and "$49.50" as an amount and how to write it. Null when it isn't one price. */
export function readPrice(text: string | null): { amount: number; symbol: string } | null {
  const found = text && /^\s*([^\d\s.,-]{0,4}|[a-z]{1,3}\.)\s*(\d[\d,.]*)\s*([^\d\s.,-]{0,4})\s*$/i.exec(text);
  if (!found) return null;
  // "1.299,00" and "12,99" on one side of the sea, "1,299.00" on the other. Three digits after either is a thousand.
  const amount = Number(
    /,\d{1,2}$/.test(found[2]) ? found[2].replaceAll(".", "").replace(",", ".") : found[2].replaceAll(",", "").replace(/\.(?=\d{3})/g, ""),
  );
  return amount > 0 ? { amount, symbol: found[1] || found[3] } : null;
}

const write = (amount: number, symbol: string) =>
  `${symbol}${amount >= 20 ? Math.round(amount).toLocaleString(symbol === "₹" ? "en-IN" : "en-US") : amount.toFixed(2)}`;

/** What each wear has cost so far, such as "₹292 a wear". Null until there's a price and a wear. */
export function costPerWear(price: string | null, times: number) {
  const read = readPrice(price);
  return read && times ? `${write(read.amount / times, read.symbol)} a wear` : null;
}

/** What a whole outfit costs. Null unless there are a few pieces, all with a price, in the same money. */
export function addPrices(prices: (string | null)[]) {
  const read = prices.map(readPrice);
  if (read.length < 2 || !read.every((price) => price !== null) || new Set(read.map((price) => price.symbol)).size > 1) return null;
  return write(read.reduce((sum, price) => sum + price.amount, 0), read[0].symbol);
}

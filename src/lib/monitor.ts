import "server-only";
import { readFile } from "node:fs/promises";
import { and, count, desc, eq, gte, lt, max, sql, sum } from "drizzle-orm";
import { db } from "./db/index.ts";
import { aiCall, bodyPhoto, garment, lookView, pictureUse, problem, purchase, render, renderTally, user, visit } from "./db/schema.ts";
import { env } from "./env.ts";

/**
 * What the person running the app sees: who uses it, what broke and what it costs. Counts only. Nothing in
 * here may return a photo, or the name of anything in somebody's closet. The privacy page promises that.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** How long problems, visits and AI calls are kept. The privacy page says so too. */
const KEEP_DAYS = 90;
export const CHART_DAYS = 14;

const day = (at: Date | number) => new Date(at).toISOString().slice(0, 10);

/** Notes that something went wrong. Never makes things worse by failing itself. */
export async function report(place: string, error: unknown, userId: string | null = null) {
  console.error(`${place}:`, error);
  const said = error instanceof Error ? error.message : String(error);
  const why = error instanceof Error && error.cause instanceof Error ? error.cause.message : "";
  // A database error lists the values that went in, which can be what someone typed.
  const short = said.split("\nparams:")[0].slice(0, 250);
  const message = (why && !said.includes(why) ? `${short} (${why})` : short).slice(0, 400);
  await db()
    .insert(problem)
    .values({ place: place.slice(0, 120), message, userId })
    .catch((failed) => console.error("Couldn't note a problem:", failed));
}

export async function noteAiCall(call: { what: string; ok: boolean; ms: number; cost: number }) {
  await db()
    .insert(aiCall)
    .values(call)
    .catch((failed) => console.error("Couldn't note an AI call:", failed));
}

const seenToday = new Set<string>();

/** Marks today as a day this person opened the app. Asks the database once a day per person. */
export async function noteVisit(userId: string) {
  const today = day(Date.now());
  const key = `${today} ${userId}`;
  if (seenToday.has(key)) return;
  for (const old of seenToday) if (!old.startsWith(today)) seenToday.delete(old);
  seenToday.add(key);
  try {
    await db().insert(visit).values({ userId, day: today }).onConflictDoNothing();
    const cutoff = new Date(Date.now() - KEEP_DAYS * DAY_MS);
    await Promise.all([
      db().delete(visit).where(lt(visit.day, day(cutoff))),
      db().delete(problem).where(lt(problem.at, cutoff)),
      db().delete(aiCall).where(lt(aiCall.at, cutoff)),
    ]);
  } catch (failed) {
    seenToday.delete(key);
    console.error("Couldn't note a visit:", failed);
  }
}

async function invitedCount() {
  if (!env.invitesFile) return null;
  const list = await readFile(/* turbopackIgnore: true */ env.invitesFile, "utf8").catch(() => "");
  return new Set(list.split("\n").map((line) => line.split("#")[0].trim().toLowerCase()).filter(Boolean)).size;
}

export type Person = {
  id: string;
  name: string;
  email: string;
  joined: Date;
  lastDay: string | null;
  days: number;
  hasPhoto: boolean;
  pieces: number;
  looks: number;
  pictures: number;
};

async function people(): Promise<Person[]> {
  const [users, photos, pieces, looks, used, visits] = await Promise.all([
    db().select().from(user).orderBy(desc(user.createdAt)),
    db().select({ userId: bodyPhoto.userId }).from(bodyPhoto),
    db().select({ userId: garment.userId, n: count() }).from(garment).where(eq(garment.wished, false)).groupBy(garment.userId),
    db().select({ userId: render.userId, n: count() }).from(render).where(eq(render.status, "done")).groupBy(render.userId),
    db().select().from(pictureUse),
    db().select({ userId: visit.userId, last: max(visit.day), n: count() }).from(visit).groupBy(visit.userId),
  ]);
  const of = <T extends { userId: string }>(rows: T[], id: string) => rows.find((row) => row.userId === id);
  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    joined: u.createdAt,
    lastDay: of(visits, u.id)?.last ?? null,
    days: of(visits, u.id)?.n ?? 0,
    hasPhoto: Boolean(of(photos, u.id)),
    pieces: of(pieces, u.id)?.n ?? 0,
    looks: of(looks, u.id)?.n ?? 0,
    pictures: (of(used, u.id)?.n ?? 0) + (of(used, u.id)?.boughtUsed ?? 0),
  }));
}

/** Each step only counts people who also took the ones before it, so the numbers can only go down. */
function funnel(everyone: Person[], invited: number | null) {
  const steps: [string, (p: Person) => boolean][] = [
    ["Signed in", () => true],
    ["Added their photo", (p) => p.hasPhoto],
    ["Added clothes", (p) => p.pieces > 0],
    ["Made a look", (p) => p.looks > 0],
    ["Came back another day", (p) => p.days > 1],
  ];
  let left = everyone;
  const counted = steps.map(([label, took]) => {
    left = left.filter(took);
    return { label, n: left.length };
  });
  // Someone taken off the invite list still counts as signed in, so the top can't be smaller than that.
  return invited === null ? counted : [{ label: "Invited", n: Math.max(invited, everyone.length) }, ...counted];
}

/** Everything on the Stats page. */
export async function overview() {
  const since = new Date(Date.now() - (CHART_DAYS - 1) * DAY_MS);
  const [everyone, invited, tally, visitors, calls, [firstCall], problems, [views], [sold]] = await Promise.all([
    people(),
    invitedCount(),
    db().select().from(renderTally),
    db().select({ day: visit.day, n: count() }).from(visit).where(gte(visit.day, day(since))).groupBy(visit.day),
    db()
      .select({
        what: aiCall.what,
        n: count(),
        failed: sql<number>`count(*) filter (where not ${aiCall.ok})`.mapWith(Number),
        cost: sql<number>`sum(${aiCall.cost})`.mapWith(Number),
        ms: sql<number>`coalesce(avg(${aiCall.ms}) filter (where ${aiCall.ok}), 0)`.mapWith(Number),
      })
      .from(aiCall)
      .groupBy(aiCall.what),
    db().select({ at: sql<Date | null>`min(${aiCall.at})`.mapWith(aiCall.at) }).from(aiCall),
    db()
      .select({
        place: problem.place,
        message: problem.message,
        n: count(),
        people: sql<number>`count(distinct ${problem.userId})`.mapWith(Number),
        last: sql<Date>`max(${problem.at})`.mapWith(problem.at),
      })
      .from(problem)
      .groupBy(problem.place, problem.message)
      .orderBy(desc(max(problem.at)))
      .limit(30),
    db().select({ n: count() }).from(lookView).where(eq(lookView.status, "done")),
    db()
      .select({ packs: count(), paise: sum(purchase.paise).mapWith(Number), pictures: sum(purchase.pictures).mapWith(Number) })
      .from(purchase)
      .where(and(eq(purchase.status, "paid"), eq(purchase.isTest, false))),
  ]);

  const days = Array.from({ length: CHART_DAYS }, (_, i) => day(since.getTime() + i * DAY_MS));
  const today = days.at(-1)!;
  const week = days.slice(-7);
  return {
    people: everyone,
    activeThisWeek: everyone.filter((p) => p.lastDay && p.lastDay >= week[0]).length,
    looks: everyone.reduce((sum, p) => sum + p.looks, 0),
    viewSets: views.n,
    sold: { packs: sold.packs, rupees: (sold.paise ?? 0) / 100, pictures: sold.pictures ?? 0 },
    funnel: funnel(everyone, invited),
    pictures: {
      used: tally.reduce((sum, row) => sum + row.n, 0),
      limit: Number.isFinite(env.rendersEver) ? env.rendersEver : null,
      today: tally.find((row) => row.day === today)?.n ?? 0,
      todayLimit: env.rendersTotalPerDay,
    },
    perDay: days.map((d) => ({
      day: d,
      pictures: tally.find((row) => row.day === d)?.n ?? 0,
      people: visitors.find((row) => row.day === d)?.n ?? 0,
    })),
    calls: calls.sort((x, y) => y.cost - x.cost),
    measuredSince: firstCall?.at ?? null,
    problems,
  };
}
export type Overview = Awaited<ReturnType<typeof overview>>;

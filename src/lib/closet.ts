import "server-only";
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { Category } from "./categories.ts";
import { db } from "./db/index.ts";
import { bodyPhoto, garment, render, renderGarment, renderTally, user } from "./db/schema.ts";
import { deleteAllPhotos, deletePhoto, photoUrl, readPhoto, savePhoto } from "./photos.ts";

/** A render still unfinished after this long has died with its server. */
const STALE_MS = 5 * 60 * 1000;

export type Garment = { id: string; name: string; category: Category; imageUrl: string };
export type Look = {
  id: string;
  state: "working" | "done" | "failed";
  error: string | null;
  isSample: boolean;
  thumbUrl: string | null;
  imageUrl: string | null;
  garments: Garment[];
};
type RenderRow = typeof render.$inferSelect;

function isStale({ status, startedAt }: Pick<RenderRow, "status" | "startedAt">) {
  return (status === "queued" || status === "running") && Date.now() - startedAt.getTime() > STALE_MS;
}

const toGarment = (g: { id: string; name: string; category: Category; photoId: string }): Garment => ({
  id: g.id,
  name: g.name,
  category: g.category,
  imageUrl: photoUrl(g.photoId, "thumb"),
});

/**
 * The only way the app reaches clothes, photos and looks. Every query in here is limited to one person,
 * and `scripts/check-access.ts` proves it. Get one from `requireSession()`.
 */
export function closetOf(userId: string) {
  const mine = {
    garment: eq(garment.userId, userId),
    body: eq(bodyPhoto.userId, userId),
    render: eq(render.userId, userId),
  };

  const garmentsWhere = (ids?: string[]) =>
    db()
      .select()
      .from(garment)
      .where(ids ? and(mine.garment, inArray(garment.id, ids)) : mine.garment)
      .orderBy(desc(garment.createdAt));

  return {
    async garments() {
      return (await garmentsWhere()).map(toGarment);
    },

    async garmentCount() {
      const [row] = await db().select({ n: count() }).from(garment).where(mine.garment);
      return row.n;
    },

    async addGarment(details: { name: string; category: Category; sourceUrl?: string }, jpeg: Buffer) {
      const photoId = await savePhoto(userId, jpeg);
      try {
        const [row] = await db()
          .insert(garment)
          .values({ ...details, userId, photoId })
          .returning();
        return row.id;
      } catch (error) {
        await deletePhoto(userId, photoId);
        throw error;
      }
    },

    async removeGarment(id: string) {
      const [row] = await db()
        .delete(garment)
        .where(and(mine.garment, eq(garment.id, id)))
        .returning();
      if (row) await deletePhoto(userId, row.photoId);
    },

    async bodyPhotoUrl() {
      const [row] = await db().select().from(bodyPhoto).where(mine.body);
      return row ? photoUrl(row.photoId, "full") : null;
    },

    async setBodyPhoto(jpeg: Buffer) {
      const [previous] = await db().select().from(bodyPhoto).where(mine.body);
      const photoId = await savePhoto(userId, jpeg);
      const next = { photoId, consentedAt: new Date() };
      try {
        await db()
          .insert(bodyPhoto)
          .values({ userId, ...next })
          .onConflictDoUpdate({ target: bodyPhoto.userId, set: next });
      } catch (error) {
        await deletePhoto(userId, photoId);
        throw error;
      }
      if (previous) await deletePhoto(userId, previous.photoId);
    },

    /** The photo ids and kinds needed to make a look. Ids that aren't this person's are left out. */
    async outfit(garmentIds: string[]) {
      const [[body], garments] = await Promise.all([
        db().select().from(bodyPhoto).where(mine.body),
        garmentIds.length ? garmentsWhere(garmentIds) : [],
      ]);
      return { bodyPhotoId: body?.photoId ?? null, garments };
    },

    async looks(id?: string): Promise<Look[]> {
      const rows = await db()
        .select()
        .from(render)
        .where(id ? and(mine.render, eq(render.id, id)) : mine.render)
        .orderBy(desc(render.createdAt))
        .limit(60);
      if (!rows.length) return [];
      const worn = await db()
        .select({ renderId: renderGarment.renderId, garment })
        .from(renderGarment)
        .innerJoin(garment, and(eq(garment.id, renderGarment.garmentId), mine.garment))
        .where(
          and(
            eq(renderGarment.userId, userId),
            inArray(
              renderGarment.renderId,
              rows.map((r) => r.id),
            ),
          ),
        );
      return rows.map((r) => ({
        id: r.id,
        state: r.status === "done" ? "done" : r.status === "failed" || isStale(r) ? "failed" : "working",
        error: r.error,
        isSample: r.provider === "sample",
        thumbUrl: r.photoId && photoUrl(r.photoId, "thumb"),
        imageUrl: r.photoId && photoUrl(r.photoId, "full"),
        garments: worn.filter((w) => w.renderId === r.id).map((w) => toGarment(w.garment)),
      }));
    },

    /** An earlier attempt at exactly this look, if there is one. */
    async findRender(cacheKey: string) {
      const [row] = await db()
        .select()
        .from(render)
        .where(and(mine.render, eq(render.cacheKey, cacheKey)));
      return row ? { id: row.id, attempts: row.attempts, retryable: row.status === "failed" || isStale(row) } : null;
    },

    /** Null when a double tap got here first, so only one of them pays for the picture. */
    async startRender(cacheKey: string, provider: string, garmentIds: string[]) {
      return db().transaction(async (tx) => {
        const [row] = await tx.insert(render).values({ userId, cacheKey, provider }).onConflictDoNothing().returning();
        if (!row) return null;
        await tx.insert(renderGarment).values(garmentIds.map((garmentId) => ({ userId, renderId: row.id, garmentId })));
        return row.id;
      });
    },

    /** Matching on attempts means two quick taps can't both start a paid retry. */
    async retryRender(id: string, attempts: number) {
      const [row] = await db()
        .update(render)
        .set({ status: "queued", error: null, attempts: attempts + 1, startedAt: new Date() })
        .where(and(mine.render, eq(render.id, id), eq(render.attempts, attempts)))
        .returning();
      return Boolean(row);
    },

    async markRunning(id: string) {
      await db()
        .update(render)
        .set({ status: "running" })
        .where(and(mine.render, eq(render.id, id)));
    },

    async finishRender(id: string, jpeg: Buffer) {
      const photoId = await savePhoto(userId, jpeg);
      const [row] = await db()
        .update(render)
        .set({ status: "done", photoId })
        .where(and(mine.render, eq(render.id, id)))
        .returning();
      // The person deleted their account while this was running, so don't leave the picture behind.
      if (!row) await deleteAllPhotos(userId);
    },

    async failRender(id: string, error: string) {
      await db()
        .update(render)
        .set({ status: "failed", error })
        .where(and(mine.render, eq(render.id, id)));
    },

    async rendersSince(since: Date) {
      const [row] = await db()
        .select({ n: count() })
        .from(render)
        .where(and(mine.render, gte(render.startedAt, since)));
      return row.n;
    },

    async photo(photoId: string) {
      const photo = await readPhoto(userId, photoId, "full");
      if (!photo) throw new Error("Photo is missing");
      return photo;
    },

    /** Removes the account and everything in it. The database clears every table that points at the user. */
    async deleteEverything() {
      await db().delete(user).where(eq(user.id, userId));
      await deleteAllPhotos(userId);
    },
  };
}

export type Closet = ReturnType<typeof closetOf>;

/**
 * Counts one AI try-on against the shared budget, or says which limit is used up.
 * The lock makes simultaneous requests take turns, so the limit can't be overshot.
 */
export async function claimPaidRender(limits: { perDay: number; ever: number }) {
  return db().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('flamingle render tally'))`);
    const today = new Date().toISOString().slice(0, 10);
    const rows = await tx.select().from(renderTally);
    if (rows.reduce((sum, row) => sum + row.n, 0) >= limits.ever) return "ever" as const;
    if ((rows.find((row) => row.day === today)?.n ?? 0) >= limits.perDay) return "today" as const;
    await tx
      .insert(renderTally)
      .values({ day: today, n: 1 })
      .onConflictDoUpdate({ target: renderTally.day, set: { n: sql`${renderTally.n} + 1` } });
    return null;
  });
}

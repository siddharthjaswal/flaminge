import "server-only";
import { and, count, desc, eq, gte, inArray, isNull, lt, not, or, sql } from "drizzle-orm";
import type { Category } from "./categories.ts";
import { db } from "./db/index.ts";
import { bodyPhoto, garment, pictureUse, render, renderGarment, renderTally, user } from "./db/schema.ts";
import { deleteAllPhotos, deletePhoto, photoUrl, readPhoto, saveCutout, savePhoto } from "./photos.ts";

/** A render still unfinished after this long has died with its server. */
const STALE_MS = 5 * 60 * 1000;

const HEAD_TO_TOE: Category[] = ["outerwear", "top", "one_piece", "bottom", "shoes"];
/** After this many tries at a cut-out, the photo stays as it is. */
const MAX_CUTOUTS = 3;

export type CutoutState = "none" | "working" | "done" | "failed";
export type GarmentDetails = {
  name: string;
  category: Category;
  colour: string | null;
  brand: string | null;
  size: string | null;
  sourceUrl: string | null;
};
export type Garment = {
  id: string;
  name: string;
  category: Category;
  /** Brand, colour and size, whichever are known. */
  note: string;
  imageUrl: string;
  /** True when the picture is just the cloth. False when it's a photo with a background. */
  isCutout: boolean;
  cutout: CutoutState;
};
export type Body = { imageUrl: string; isCutout: boolean; cutout: CutoutState; since: Date };
export type Look = {
  id: string;
  state: "working" | "done" | "failed";
  error: string | null;
  isSample: boolean;
  thumbUrl: string | null;
  imageUrl: string | null;
  isCutout: boolean;
  madeAt: Date;
  garments: Garment[];
};
/** What a cut-out is made of: one garment, or the photo of the person. */
export type CutoutTarget = { garmentId: string } | "body";
type RenderRow = typeof render.$inferSelect;
type GarmentRow = typeof garment.$inferSelect;
type CutoutRow = Pick<GarmentRow, "cutoutId" | "cutoutStatus" | "cutoutStartedAt">;

function isStale({ status, startedAt }: Pick<RenderRow, "status" | "startedAt">) {
  return (status === "queued" || status === "running") && Date.now() - startedAt.getTime() > STALE_MS;
}

function cutoutState({ cutoutStatus: status, cutoutStartedAt }: CutoutRow): CutoutState {
  if (!status || !cutoutStartedAt) return "none";
  if (status === "done") return "done";
  return status === "failed" || isStale({ status, startedAt: cutoutStartedAt }) ? "failed" : "working";
}

/** Someone who went back to their photo has tries behind them but no status, and is left alone. */
const isUncut = (row: CutoutRow & { cutoutAttempts: number }) =>
  !row.cutoutId &&
  (cutoutState(row) === "none" ? !row.cutoutAttempts : cutoutState(row) === "failed" && row.cutoutAttempts < MAX_CUTOUTS);

const toGarment = (g: GarmentRow): Garment => ({
  id: g.id,
  name: g.name,
  category: g.category,
  note: [g.brand, g.colour, g.size && `size ${g.size}`]
    .filter(Boolean)
    .join(", ")
    .replace(/^./, (first) => first.toUpperCase()),
  imageUrl: photoUrl(g.cutoutId ?? g.photoId, "thumb"),
  isCutout: Boolean(g.cutoutId),
  cutout: cutoutState(g),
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

  const deletePictures = (row: { photoId: string; cutoutId: string | null }) =>
    Promise.all([row.photoId, row.cutoutId].map((id) => id && deletePhoto(userId, id)));

  // Both tables have the same photo and cut-out columns, and those are all this touches.
  const cutoutPlace = (target: CutoutTarget) =>
    target === "body"
      ? { table: bodyPhoto as unknown as typeof garment, where: mine.body }
      : { table: garment, where: and(mine.garment, eq(garment.id, target.garmentId)) };

  return {
    async garments() {
      return (await garmentsWhere()).map(toGarment);
    },

    async garmentCount() {
      const [row] = await db().select({ n: count() }).from(garment).where(mine.garment);
      return row.n;
    },

    async addGarment(details: Partial<GarmentDetails> & Pick<GarmentDetails, "name" | "category">, jpeg: Buffer) {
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

    /** Everything the edit screen shows about one piece. */
    async garment(id: string) {
      const [row] = await garmentsWhere([id]);
      if (!row) return null;
      const { name, category, colour, brand, size, sourceUrl } = row;
      return {
        ...toGarment(row),
        imageUrl: row.cutoutId ? photoUrl(row.cutoutId, "cutout") : photoUrl(row.photoId, "full"),
        canRetry: row.cutoutAttempts < MAX_CUTOUTS,
        details: { name, category, colour, brand, size, sourceUrl } satisfies GarmentDetails,
      };
    },

    async updateGarment(id: string, details: GarmentDetails) {
      await db()
        .update(garment)
        .set(details)
        .where(and(mine.garment, eq(garment.id, id)));
    },

    async removeGarment(id: string) {
      const [row] = await db()
        .delete(garment)
        .where(and(mine.garment, eq(garment.id, id)))
        .returning();
      if (row) await deletePictures(row);
    },

    /** What still shows its background: never cut out, or it failed and is worth another try. */
    async uncut(): Promise<CutoutTarget[]> {
      const [pieces, [body]] = await Promise.all([
        garmentsWhere(),
        db().select().from(bodyPhoto).where(mine.body),
      ]);
      return [
        ...(body && isUncut(body) ? (["body"] as const) : []),
        ...pieces.filter(isUncut).map((g) => ({ garmentId: g.id })),
      ];
    },

    /** Null when one is already being made, or it has been tried too often. */
    async startCutout(target: CutoutTarget) {
      const { table, where } = cutoutPlace(target);
      const [row] = await db()
        .update(table)
        .set({
          cutoutStatus: "running",
          cutoutStartedAt: new Date(),
          cutoutAttempts: sql`${table.cutoutAttempts} + 1`,
        })
        .where(
          and(
            where,
            lt(table.cutoutAttempts, MAX_CUTOUTS),
            or(
              isNull(table.cutoutStatus),
              not(inArray(table.cutoutStatus, ["queued", "running"])),
              lt(table.cutoutStartedAt, new Date(Date.now() - STALE_MS)),
            ),
          ),
        )
        .returning({ photoId: table.photoId });
      return row?.photoId ?? null;
    },

    /** `photoId` is the photo it was made from. If that has been replaced meanwhile, the cut-out is thrown away. */
    async finishCutout(target: CutoutTarget, photoId: string, webp: Buffer) {
      const { table, where } = cutoutPlace(target);
      const current = and(where, eq(table.photoId, photoId));
      const [before] = await db().select({ cutoutId: table.cutoutId }).from(table).where(current);
      const cutoutId = await saveCutout(userId, webp);
      const [row] = await db()
        .update(table)
        .set({ cutoutId, cutoutStatus: "done" })
        .where(current)
        .returning({ photoId: table.photoId });
      if (!row) await deletePhoto(userId, cutoutId);
      else if (before?.cutoutId) await deletePhoto(userId, before.cutoutId);
    },

    async failCutout(target: CutoutTarget, photoId: string) {
      const { table, where } = cutoutPlace(target);
      await db()
        .update(table)
        .set({ cutoutStatus: "failed" })
        .where(and(where, eq(table.photoId, photoId)));
    },

    /** Undoes `startCutout` when the budget is used up, so it doesn't count as a try. */
    async cancelCutout(target: CutoutTarget, photoId: string) {
      const { table, where } = cutoutPlace(target);
      await db()
        .update(table)
        .set({
          cutoutStatus: sql`case when ${table.cutoutId} is null then null else 'done'::render_status end`,
          cutoutAttempts: sql`${table.cutoutAttempts} - 1`,
        })
        .where(and(where, eq(table.photoId, photoId)));
    },

    /** Goes back to the photo, for when the cut-out got the piece wrong. */
    async dropCutout(garmentId: string) {
      const [before] = await garmentsWhere([garmentId]);
      if (!before?.cutoutId) return;
      await db()
        .update(garment)
        .set({ cutoutId: null, cutoutStatus: null })
        .where(and(mine.garment, eq(garment.id, garmentId)));
      await deletePhoto(userId, before.cutoutId);
    },

    async body(): Promise<Body | null> {
      const [row] = await db().select().from(bodyPhoto).where(mine.body);
      if (!row) return null;
      return {
        imageUrl: row.cutoutId ? photoUrl(row.cutoutId, "cutout") : photoUrl(row.photoId, "full"),
        isCutout: Boolean(row.cutoutId),
        cutout: cutoutState(row),
        since: row.consentedAt,
      };
    },

    async setBodyPhoto(jpeg: Buffer) {
      const [previous] = await db().select().from(bodyPhoto).where(mine.body);
      const photoId = await savePhoto(userId, jpeg);
      const next = {
        photoId,
        consentedAt: new Date(),
        cutoutId: null,
        cutoutStatus: null,
        cutoutStartedAt: null,
        cutoutAttempts: 0,
      };
      try {
        await db()
          .insert(bodyPhoto)
          .values({ userId, ...next })
          .onConflictDoUpdate({ target: bodyPhoto.userId, set: next });
      } catch (error) {
        await deletePhoto(userId, photoId);
        throw error;
      }
      if (previous) await deletePictures(previous);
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
        imageUrl: r.photoId && photoUrl(r.photoId, r.isCutout ? "cutout" : "full"),
        isCutout: r.isCutout,
        madeAt: r.createdAt,
        garments: worn
          .filter((w) => w.renderId === r.id)
          .map((w) => toGarment(w.garment))
          .sort((x, y) => HEAD_TO_TOE.indexOf(x.category) - HEAD_TO_TOE.indexOf(y.category)),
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

    async finishRender(id: string, picture: Buffer, isCutout = false) {
      const photoId = await (isCutout ? saveCutout : savePhoto)(userId, picture);
      const [row] = await db()
        .update(render)
        .set({ status: "done", photoId, isCutout })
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

    async picturesUsed() {
      const [row] = await db().select().from(pictureUse).where(eq(pictureUse.userId, userId));
      return row?.n ?? 0;
    },

    /**
     * Counts one AI picture against the shared budget and this person's share, or says which is used up.
     * The lock makes simultaneous requests take turns, so no limit can be overshot.
     */
    async claimPicture(limits: { perDay: number; ever: number; perPerson: number | null }) {
      return db().transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('flamingle render tally'))`);
        const today = new Date().toISOString().slice(0, 10);
        const rows = await tx.select().from(renderTally);
        if (rows.reduce((sum, row) => sum + row.n, 0) >= limits.ever) return "ever" as const;
        const [mineSoFar] = await tx.select().from(pictureUse).where(eq(pictureUse.userId, userId));
        if (limits.perPerson !== null && (mineSoFar?.n ?? 0) >= limits.perPerson) return "person" as const;
        if ((rows.find((row) => row.day === today)?.n ?? 0) >= limits.perDay) return "today" as const;
        await tx
          .insert(renderTally)
          .values({ day: today, n: 1 })
          .onConflictDoUpdate({ target: renderTally.day, set: { n: sql`${renderTally.n} + 1` } });
        await tx
          .insert(pictureUse)
          .values({ userId, n: 1 })
          .onConflictDoUpdate({ target: pictureUse.userId, set: { n: sql`${pictureUse.n} + 1` } });
        return null;
      });
    },

    /** Gives a picture back when it didn't work. The shared count keeps it, since we may still have paid. */
    async refundPicture() {
      await db()
        .update(pictureUse)
        .set({ n: sql`greatest(${pictureUse.n} - 1, 0)` })
        .where(eq(pictureUse.userId, userId));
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

/** Counts one photo reading. These cost next to nothing, so one daily limit is enough. */
export async function claimRead(perDay: number) {
  const day = new Date().toISOString().slice(0, 10);
  const [row] = await db()
    .insert(renderTally)
    .values({ day, n: 0, reads: 1 })
    .onConflictDoUpdate({ target: renderTally.day, set: { reads: sql`${renderTally.reads} + 1` } })
    .returning();
  return row.reads <= perDay;
}

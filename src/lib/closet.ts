import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, count, desc, eq, gt, gte, inArray, isNull, lt, ne, not, or, sql } from "drizzle-orm";
import type { Category } from "./categories.ts";
import type { WornBy } from "./clothing-types.ts";
import { db } from "./db/index.ts";
import {
  bodyPhoto,
  friendInvite,
  friendship,
  garment,
  idea,
  ideaAsk,
  lookView,
  pictureUse,
  render,
  renderGarment,
  renderTally,
  suggestion,
  user,
  type Suggestion,
} from "./db/schema.ts";
import type { Missing, NewIdea } from "./ideas.ts";
import type { Ask } from "./occasions.ts";
import { VIEW_KINDS, VIEWS, type ViewKind } from "./views.ts";
import { deleteAllPhotos, deletePhoto, photoUrl, readPhoto, saveCutout, savePhoto, type PhotoSize } from "./photos.ts";

/** A render still unfinished after this long has died with its server. */
const STALE_MS = 5 * 60 * 1000;

const HEAD_TO_TOE: Category[] = ["outerwear", "top", "one_piece", "bottom", "shoes"];
/** After this many tries at a cut-out, the photo stays as it is. */
const MAX_CUTOUTS = 3;
const MAX_VIEWS = 3;

export type CutoutState = "none" | "working" | "done" | "failed";
export type GarmentDetails = {
  name: string;
  category: Category;
  type: string | null;
  wornBy: WornBy | null;
  colour: string | null;
  brand: string | null;
  size: string | null;
  sourceUrl: string | null;
};
export type Garment = {
  id: string;
  name: string;
  category: Category;
  type: string | null;
  wornBy: WornBy | null;
  /** Colour and size, whichever are known and not already in the name. */
  detail: string;
  brand: string | null;
  /** The detail and the brand together, for a single line. */
  note: string;
  imageUrl: string;
  /** True when the picture is just the cloth. False when it's a photo with a background. */
  isCutout: boolean;
  cutout: CutoutState;
  /** On the wishlist, not owned yet. */
  wished: boolean;
};
export type UsualSizes = Partial<Record<Category, string>>;
export type Wish = Garment & { price: string | null; sourceUrl: string | null };
export type { Suggestion };
export type ShopsFor = (typeof suggestion.$inferSelect)["shopsFor"];
export type FriendKind = (typeof friendship.$inferSelect)["kind"];
export type Friend = { id: string; name: string; kind: FriendKind };
export type Body = { imageUrl: string; isCutout: boolean; cutout: CutoutState; since: Date };
export type Look = {
  id: string;
  state: "working" | "done" | "failed";
  error: string | null;
  isSample: boolean;
  thumbUrl: string | null;
  imageUrl: string | null;
  isCutout: boolean;
  favourite: boolean;
  madeAt: Date;
  /** Later than `madeAt` when it had to be tried again. */
  startedAt: Date;
  /** The secret part of its link, while it is being shared. */
  shareToken: string | null;
  garments: Garment[];
};
export type LookViews = {
  kind: ViewKind;
  /** "none" when nobody has asked for them yet. */
  state: "none" | "working" | "done" | "failed";
  canMake: boolean;
  pictures: { id: string; name: string; imageUrl: string; thumbUrl: string }[];
};
export type Idea = { id: string; ask: Ask; name: string; why: string; saved: boolean; garments: Garment[] };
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

const detailOf = (g: GarmentRow) =>
  [
    g.colour && !g.name.toLowerCase().includes(g.colour.toLowerCase()) && g.colour,
    // "Size M" reads well. "Size One Size" and "Size UK 8" don't.
    g.size && (/ /.test(g.size) ? g.size : `Size ${g.size}`),
  ]
    .filter(Boolean)
    .join(", ");

const toGarment = (g: GarmentRow, url = photoUrl): Garment => ({
  id: g.id,
  name: g.name,
  category: g.category,
  type: g.type,
  wornBy: g.wornBy,
  detail: detailOf(g),
  brand: g.brand,
  note: [detailOf(g), g.brand].filter(Boolean).join(", "),
  imageUrl: url(g.cutoutId ?? g.photoId, "thumb"),
  isCutout: Boolean(g.cutoutId),
  cutout: cutoutState(g),
  wished: g.wished,
});
const toWish = (g: GarmentRow, url = photoUrl): Wish => ({
  ...toGarment(g, url),
  price: g.price,
  sourceUrl: g.sourceUrl,
});

const INVITE_DAYS = 7;
const MAX_INVITES = 10;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const firstName = (name: string) => name.trim().split(/\s+/)[0] || "Someone";

/**
 * The only way the app reaches clothes, photos and looks. Every query in here is limited to one person,
 * and `scripts/check-access.ts` proves it. Get one from `requireSession()`.
 */
export function closetOf(userId: string) {
  const mine = {
    garment: eq(garment.userId, userId),
    body: eq(bodyPhoto.userId, userId),
    render: eq(render.userId, userId),
    view: eq(lookView.userId, userId),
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
    userId,
    /** What this person owns. */
    async garments() {
      return (await garmentsWhere()).filter((g) => !g.wished).map((g) => toGarment(g));
    },

    async wishes() {
      return (await garmentsWhere()).filter((g) => g.wished).map((g) => toWish(g));
    },

    /** Moves a piece from the wishlist to the closet. False when it wasn't on the wishlist. */
    async gotWish(id: string) {
      const rows = await db()
        .update(garment)
        .set({ wished: false, createdAt: new Date() })
        .where(and(mine.garment, eq(garment.id, id), eq(garment.wished, true)))
        .returning({ id: garment.id });
      return rows.length > 0;
    },

    async garmentCount() {
      const [row] = await db().select({ n: count() }).from(garment).where(mine.garment);
      return row.n;
    },

    async addGarment(
      details: Partial<GarmentDetails> &
        Pick<GarmentDetails, "name" | "category"> & { wished?: boolean; price?: string | null },
      jpeg: Buffer,
    ) {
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
      const { name, category, type, wornBy, colour, brand, size, sourceUrl } = row;
      return {
        ...toGarment(row),
        imageUrl: row.cutoutId ? photoUrl(row.cutoutId, "cutout") : photoUrl(row.photoId, "full"),
        canRetry: row.cutoutAttempts < MAX_CUTOUTS,
        details: { name, category, type, wornBy, colour, brand, size, sourceUrl } satisfies GarmentDetails,
      };
    },

    /** Pieces nobody has given a type yet, with the photo to work it out from. Oldest first, wishes included. */
    async untidy(limit: number) {
      return db()
        .select()
        .from(garment)
        .where(and(mine.garment, isNull(garment.type)))
        .orderBy(garment.createdAt)
        .limit(limit);
    },

    /** Whose section most of their clothes come from. Null until there are enough to say. */
    async mostlyFor() {
      const rows = await db()
        .select({ wornBy: garment.wornBy, n: count() })
        .from(garment)
        .where(and(mine.garment, inArray(garment.wornBy, ["men", "women"])))
        .groupBy(garment.wornBy);
      const all = rows.reduce((sum, row) => sum + row.n, 0);
      const most = rows.find((row) => row.n >= 3 && row.n / all >= 0.75)?.wornBy;
      return most === "men" || most === "women" ? most : null;
    },

    /** The size they always buy, for each kind they have two or more of. Nothing where they vary. */
    async usualSizes(): Promise<UsualSizes> {
      const rows = await db()
        .select({ category: garment.category, sizes: sql<string[]>`array_agg(${garment.size})` })
        .from(garment)
        .where(and(mine.garment, not(garment.wished), not(isNull(garment.size))))
        .groupBy(garment.category);
      return Object.fromEntries(
        rows.filter(({ sizes }) => sizes.length > 1 && new Set(sizes).size === 1).map((r) => [r.category, r.sizes[0]]),
      );
    },

    async untidyCount() {
      const [row] = await db()
        .select({ n: count() })
        .from(garment)
        .where(and(mine.garment, isNull(garment.type)));
      return row.n;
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
        ...pieces.filter((g) => !g.wished && isUncut(g)).map((g) => ({ garmentId: g.id })),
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

    async looks(id?: string, onlyFavourites = false): Promise<Look[]> {
      const rows = await db()
        .select()
        .from(render)
        .where(and(mine.render, id ? eq(render.id, id) : undefined, onlyFavourites ? render.favourite : undefined))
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
        favourite: r.favourite,
        madeAt: r.createdAt,
        startedAt: r.startedAt,
        shareToken: r.shareToken,
        garments: worn
          .filter((w) => w.renderId === r.id)
          .map((w) => toGarment(w.garment))
          .sort((x, y) => HEAD_TO_TOE.indexOf(x.category) - HEAD_TO_TOE.indexOf(y.category)),
      }));
    },

    async favouriteLook(id: string, favourite: boolean) {
      await db()
        .update(render)
        .set({ favourite })
        .where(and(mine.render, eq(render.id, id)));
    },

    /** Removes a look, its extra views and its link. Not while it's being made, so nobody pays for one they threw away. */
    async deleteLook(id: string) {
      const [look] = await db()
        .select()
        .from(render)
        .where(and(mine.render, eq(render.id, id)));
      if (!look || (["queued", "running"].includes(look.status) && !isStale(look))) return false;
      const views = await db()
        .select({ photoIds: lookView.photoIds })
        .from(lookView)
        .where(and(mine.view, eq(lookView.renderId, id)));
      await db()
        .delete(render)
        .where(and(mine.render, eq(render.id, id)));
      const photoIds = [look.photoId, ...views.flatMap((v) => v.photoIds ?? [])];
      await Promise.all(photoIds.map((photoId) => photoId && deletePhoto(userId, photoId)));
      return true;
    },

    /** Starts sharing a finished look, or returns the link it already has. */
    async shareLook(id: string) {
      const token = randomBytes(18).toString("base64url");
      const [row] = await db()
        .update(render)
        .set({ shareToken: sql`coalesce(${render.shareToken}, ${token})` })
        .where(and(mine.render, eq(render.id, id), eq(render.status, "done")))
        .returning({ token: render.shareToken });
      return row?.token ?? null;
    },

    /** The link stops working at once. Sharing again makes a different one. */
    async stopSharingLook(id: string) {
      await db()
        .update(render)
        .set({ shareToken: null })
        .where(and(mine.render, eq(render.id, id)));
    },

    /** Extra views of one look, one entry per kind whether or not they've been made. */
    async lookViews(lookId: string): Promise<LookViews[]> {
      const rows = await db()
        .select()
        .from(lookView)
        .where(and(mine.view, eq(lookView.renderId, lookId)));
      return VIEW_KINDS.map((kind) => {
        const row = rows.find((r) => r.kind === kind);
        const state = !row ? "none" : row.status === "done" ? "done" : row.status === "failed" || isStale(row) ? "failed" : "working";
        return {
          kind,
          state,
          canMake: state !== "working" && (row?.attempts ?? 0) < MAX_VIEWS,
          pictures: (row?.photoIds ?? []).map((id, i) => ({
            id,
            name: VIEWS[kind].names[i],
            imageUrl: photoUrl(id, "cutout"),
            thumbUrl: photoUrl(id, "thumb"),
          })),
        };
      });
    },

    /** The picture to work from, or null when this look can't have views, they're being made, or it was tried too often. */
    async startViews(lookId: string, kind: ViewKind) {
      const [look] = await db()
        .select({ photoId: render.photoId })
        .from(render)
        .where(and(mine.render, eq(render.id, lookId), eq(render.status, "done"), render.isCutout));
      if (!look?.photoId) return null;
      const [row] = await db()
        .insert(lookView)
        .values({ userId, renderId: lookId, kind })
        .onConflictDoUpdate({
          target: [lookView.renderId, lookView.kind],
          set: { status: "running", startedAt: new Date(), attempts: sql`${lookView.attempts} + 1` },
          setWhere: and(
            mine.view,
            lt(lookView.attempts, MAX_VIEWS),
            or(inArray(lookView.status, ["done", "failed"]), lt(lookView.startedAt, new Date(Date.now() - STALE_MS))),
          ),
        })
        .returning();
      return row ? look.photoId : null;
    },

    async finishViews(lookId: string, kind: ViewKind, pictures: Buffer[]) {
      const place = and(mine.view, eq(lookView.renderId, lookId), eq(lookView.kind, kind));
      const [before] = await db().select({ photoIds: lookView.photoIds }).from(lookView).where(place);
      const photoIds = await Promise.all(pictures.map((picture) => saveCutout(userId, picture)));
      const [row] = await db().update(lookView).set({ photoIds, status: "done" }).where(place).returning();
      // Gone in the meantime, along with the account: keep nothing.
      const unwanted = row ? (before?.photoIds ?? []) : photoIds;
      await Promise.all(unwanted.map((id) => deletePhoto(userId, id)));
    },

    async failViews(lookId: string, kind: ViewKind) {
      await db()
        .update(lookView)
        .set({ status: "failed" })
        .where(and(mine.view, eq(lookView.renderId, lookId), eq(lookView.kind, kind)));
    },

    /** Undoes `startViews` when the budget is used up, so it doesn't count as a try. */
    async cancelViews(lookId: string, kind: ViewKind) {
      const place = and(mine.view, eq(lookView.renderId, lookId), eq(lookView.kind, kind));
      await db().delete(lookView).where(and(place, eq(lookView.attempts, 1)));
      await db()
        .update(lookView)
        .set({
          status: sql`case when ${lookView.photoIds} is null then 'failed'::render_status else 'done'::render_status end`,
          attempts: sql`${lookView.attempts} - 1`,
        })
        .where(place);
    },

    /** The cut-outs of a look: the person, or another view of them, and each piece that has one. */
    async lookCutouts(id: string, viewId: string | null = null) {
      const [row] = await db()
        .select()
        .from(render)
        .where(and(mine.render, eq(render.id, id), eq(render.status, "done")));
      if (!row?.photoId) return null;
      if (viewId && !(await this.lookViews(id)).some((v) => v.pictures.some((p) => p.id === viewId))) return null;
      const pieces = await db()
        .select({ category: garment.category, cutoutId: garment.cutoutId })
        .from(renderGarment)
        .innerJoin(garment, and(eq(garment.id, renderGarment.garmentId), mine.garment))
        .where(and(eq(renderGarment.userId, userId), eq(renderGarment.renderId, id)));
      const read = (photoId: string) => readPhoto(userId, photoId, "cutout");
      return {
        person: row.isCutout ? await read(viewId ?? row.photoId) : null,
        pieces: await Promise.all(
          pieces.map(async ({ category, cutoutId }) => ({ category, cutout: cutoutId && (await read(cutoutId)) })),
        ),
      };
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
      // The look or the whole account was deleted while this was running, so don't leave the picture behind.
      if (!row) await deletePhoto(userId, photoId);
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

    async suggestions() {
      const [row] = await db().select().from(suggestion).where(eq(suggestion.userId, userId));
      return row ?? null;
    },

    async saveSuggestions(next: { shopsFor: ShopsFor; items: Suggestion[]; basedOn: string }) {
      await db()
        .insert(suggestion)
        .values({ userId, ...next })
        .onConflictDoUpdate({ target: suggestion.userId, set: next });
    },

    /** Outfits thought up for this person. One that lost a piece is left out, since it can't be worn. */
    async ideas(): Promise<{ last: { ask: Ask; missing: Missing | null } | null; ideas: Idea[] }> {
      const [[last], rows, owned] = await Promise.all([
        db().select().from(ideaAsk).where(eq(ideaAsk.userId, userId)),
        db().select().from(idea).where(eq(idea.userId, userId)).orderBy(desc(idea.createdAt), idea.place),
        this.garments(),
      ]);
      const byId = new Map(owned.map((g) => [g.id, g]));
      return {
        last: last ? { ask: last.ask, missing: last.missing } : null,
        ideas: rows.flatMap(({ garmentIds, id, ask, name, why, saved }) => {
          const garments = garmentIds.flatMap((g) => byId.get(g) ?? []);
          return garments.length === garmentIds.length ? [{ id, ask, name, why, saved, garments }] : [];
        }),
      };
    },

    /** Replaces the last ideas, except the saved ones. */
    async saveIdeas(ask: Ask, ideas: NewIdea[], missing: Missing | null) {
      await db().transaction(async (tx) => {
        await tx.delete(idea).where(and(eq(idea.userId, userId), eq(idea.saved, false)));
        await tx.insert(idea).values(ideas.map((one, place) => ({ ...one, userId, ask, place })));
        await tx
          .insert(ideaAsk)
          .values({ userId, ask, missing })
          .onConflictDoUpdate({ target: ideaAsk.userId, set: { ask, missing } });
      });
    },

    /** The cut-outs of an idea's clothes. Null when it isn't theirs, or a piece has no cut-out. */
    async ideaCutouts(id: string) {
      const [row] = await db()
        .select({ garmentIds: idea.garmentIds })
        .from(idea)
        .where(and(eq(idea.userId, userId), eq(idea.id, id)));
      if (!row) return null;
      const pieces = await Promise.all(
        (await garmentsWhere(row.garmentIds)).map(async ({ category, cutoutId }) => ({
          category,
          cutout: cutoutId && (await readPhoto(userId, cutoutId, "cutout")),
        })),
      );
      const whole = pieces.flatMap(({ category, cutout }) => (cutout ? [{ category, cutout }] : []));
      return whole.length === row.garmentIds.length ? whole : null;
    },

    async keepIdea(id: string, saved: boolean) {
      await db()
        .update(idea)
        .set({ saved })
        .where(and(eq(idea.userId, userId), eq(idea.id, id)));
    },

    // ---- Sharing. Friends see clothes and wishes. Photos of the person and looks are never shared. ----

    /** Makes a link's secret part. It works once. Null when too many are waiting to be used. */
    async inviteFriend(kind: FriendKind) {
      await db()
        .delete(friendInvite)
        .where(and(eq(friendInvite.userId, userId), lt(friendInvite.expiresAt, new Date())));
      const [waiting] = await db().select({ n: count() }).from(friendInvite).where(eq(friendInvite.userId, userId));
      if (waiting.n >= MAX_INVITES) return null;
      const token = randomBytes(24).toString("base64url");
      const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);
      await db().insert(friendInvite).values({ tokenHash: hash(token), userId, kind, expiresAt });
      return token;
    },

    /** Who sent this link. Null when it's used, expired or made up. */
    async readInvite(token: string) {
      const [row] = await db()
        .select({ id: user.id, name: user.name, kind: friendInvite.kind })
        .from(friendInvite)
        .innerJoin(user, eq(user.id, friendInvite.userId))
        .where(and(eq(friendInvite.tokenHash, hash(token)), gt(friendInvite.expiresAt, new Date())));
      return row ? { name: firstName(row.name), kind: row.kind, isMine: row.id === userId } : null;
    },

    /** Joins the two closets, and uses up the link. */
    async acceptInvite(token: string) {
      return db().transaction(async (tx) => {
        const [invite] = await tx
          .delete(friendInvite)
          .where(
            and(
              eq(friendInvite.tokenHash, hash(token)),
              gt(friendInvite.expiresAt, new Date()),
              ne(friendInvite.userId, userId),
            ),
          )
          .returning();
        if (!invite) return null;
        const { userId: friendId, kind } = invite;
        for (const pair of [
          { userId, friendId, kind },
          { userId: friendId, friendId: userId, kind },
        ]) {
          await tx
            .insert(friendship)
            .values(pair)
            .onConflictDoUpdate({ target: [friendship.userId, friendship.friendId], set: { kind } });
        }
        return friendId;
      });
    },

    async friends(): Promise<Friend[]> {
      const rows = await db()
        .select({ id: user.id, name: user.name, kind: friendship.kind })
        .from(friendship)
        .innerJoin(user, eq(user.id, friendship.friendId))
        .where(eq(friendship.userId, userId))
        .orderBy(friendship.kind, friendship.since);
      return rows.map((row) => ({ ...row, name: firstName(row.name) }));
    },

    /** Ends it for both, straight away. */
    async unfriend(friendId: string) {
      await db()
        .delete(friendship)
        .where(
          or(
            and(eq(friendship.userId, userId), eq(friendship.friendId, friendId)),
            and(eq(friendship.userId, friendId), eq(friendship.friendId, userId)),
          ),
        );
    },

    /** Null unless both people agreed to share. */
    async friendCloset(friendId: string) {
      const friend = (await this.friends()).find((f) => f.id === friendId);
      if (!friend) return null;
      const rows = await db()
        .select()
        .from(garment)
        .where(eq(garment.userId, friendId))
        .orderBy(desc(garment.createdAt));
      const url = (photoId: string, size: PhotoSize) => `/people/${friendId}/photos/${photoId}/${size}`;
      return {
        ...friend,
        garments: rows.filter((g) => !g.wished).map((g) => toGarment(g, url)),
        wishes: rows.filter((g) => g.wished).map((g) => toWish(g, url)),
      };
    },

    /**
     * A friend's picture, only if it's of one of their clothes. Once a piece has been cut out, its
     * original photo stays private: it can show their home, or them.
     */
    async friendPhoto(friendId: string, photoId: string, size: PhotoSize) {
      const [allowed] = await db()
        .select({ id: garment.id })
        .from(friendship)
        .innerJoin(garment, eq(garment.userId, friendship.friendId))
        .where(
          and(
            eq(friendship.userId, userId),
            eq(friendship.friendId, friendId),
            or(eq(garment.cutoutId, photoId), and(isNull(garment.cutoutId), eq(garment.photoId, photoId))),
          ),
        )
        .limit(1);
      return allowed ? readPhoto(friendId, photoId, size) : null;
    },

    async picturesUsed() {
      const [row] = await db().select().from(pictureUse).where(eq(pictureUse.userId, userId));
      return row?.n ?? 0;
    },

    /**
     * Counts AI pictures against the shared budget and this person's share, or says which is used up.
     * `onUs` leaves their share alone, for making something again that we got wrong.
     * The lock makes simultaneous requests take turns, so no limit can be overshot.
     */
    async claimPicture(limits: { perDay: number; ever: number; perPerson: number | null }, n = 1, onUs = false) {
      return db().transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('flamingle render tally'))`);
        const today = new Date().toISOString().slice(0, 10);
        const rows = await tx.select().from(renderTally);
        if (rows.reduce((sum, row) => sum + row.n, 0) + n > limits.ever) return "ever" as const;
        const [mineSoFar] = await tx.select().from(pictureUse).where(eq(pictureUse.userId, userId));
        if (!onUs && limits.perPerson !== null && (mineSoFar?.n ?? 0) + n > limits.perPerson) return "person" as const;
        if ((rows.find((row) => row.day === today)?.n ?? 0) + n > limits.perDay) return "today" as const;
        await tx
          .insert(renderTally)
          .values({ day: today, n })
          .onConflictDoUpdate({ target: renderTally.day, set: { n: sql`${renderTally.n} + ${n}` } });
        if (onUs) return null;
        await tx
          .insert(pictureUse)
          .values({ userId, n })
          .onConflictDoUpdate({ target: pictureUse.userId, set: { n: sql`${pictureUse.n} + ${n}` } });
        return null;
      });
    },

    /** Gives pictures back when they didn't work. The shared count keeps them, since we may still have paid. */
    async refundPicture(n = 1) {
      await db()
        .update(pictureUse)
        .set({ n: sql`greatest(${pictureUse.n} - ${n}, 0)` })
        .where(eq(pictureUse.userId, userId));
    },

    async photo(photoId: string, size: "full" | "cutout" = "full") {
      const photo = await readPhoto(userId, photoId, size);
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
 * A look someone chose to share, for anyone holding its link. Says what's worn and nothing about who they are.
 */
export async function sharedLook(token: string) {
  const [row] = await db().select().from(render).where(eq(render.shareToken, token));
  if (!row?.photoId || row.status !== "done") return null;
  const pieces = await db()
    .select({ name: garment.name, brand: garment.brand, category: garment.category })
    .from(renderGarment)
    .innerJoin(garment, and(eq(garment.id, renderGarment.garmentId), eq(garment.userId, row.userId)))
    .where(eq(renderGarment.renderId, row.id));
  const { userId, photoId, isCutout } = row;
  return {
    isCutout,
    pieces: pieces.sort((x, y) => HEAD_TO_TOE.indexOf(x.category) - HEAD_TO_TOE.indexOf(y.category)),
    picture: () => readPhoto(userId, photoId, isCutout ? "cutout" : "full"),
  };
}

/** Counts one small AI question: reading a photo, or checking one is suitable. Each kind has its own daily limit. */
async function claimSmall(kind: "reads" | "checks", perDay: number) {
  const day = new Date().toISOString().slice(0, 10);
  const [row] = await db()
    .insert(renderTally)
    .values({ day, n: 0, [kind]: 1 })
    .onConflictDoUpdate({ target: renderTally.day, set: { [kind]: sql`${renderTally[kind]} + 1` } })
    .returning();
  return row[kind] <= perDay;
}
export const claimRead = (perDay: number) => claimSmall("reads", perDay);
export const claimCheck = (perDay: number) => claimSmall("checks", perDay);

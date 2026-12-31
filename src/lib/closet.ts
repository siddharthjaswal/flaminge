import "server-only";
import { createHash, randomBytes } from "node:crypto";
import sharp from "sharp";
import { and, count, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, ne, not, notExists, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Category } from "./categories.ts";
import type { WornBy } from "./clothing-types.ts";
import { db } from "./db/index.ts";
import {
  bodyPhoto,
  diary,
  event,
  eventGuest,
  eventOutfit,
  eventPart,
  friendInvite,
  friendship,
  garment,
  idea,
  ideaAsk,
  loan,
  lookLove,
  lookView,
  measurements,
  pictureUse,
  poll,
  pollVote,
  render,
  renderGarment,
  renderTally,
  suitcase,
  together,
  togetherMember,
  turnedDown,
  user,
} from "./db/schema.ts";
import type { Missing, NewIdea } from "./ideas.ts";
import { lookName } from "./look-name.ts";
import type { Ask } from "./occasions.ts";
import { anyOf } from "./any-of.ts";
import { asGarment, FIRST_POSES, firstOutfit } from "./first-outfits.ts";
import { givenBack, type Pictures } from "./picture-use.ts";
import { nextPose, POSES, type PoseId } from "./poses.ts";
import { VIEW_KINDS, VIEWS, type ViewKind } from "./views.ts";
import { measureColours } from "./style/measure.ts";
import { addDays, dayOf, type Day, type Entry } from "./style/diary.ts";
import type { StylePiece } from "./style/score.ts";
import type { Opinions } from "./style/taste.ts";
import type { Measured, Owned } from "./style/sizes.ts";
import { deleteAllPhotos, deletePhoto, photoUrl, readPhoto, saveCutout, savePhoto, type PhotoSize } from "./photos.ts";

/** Try-ons are made from JPEGs. Pale grey, so a white tee doesn't vanish into it. */
const flatten = (webp: Buffer) => sharp(webp).flatten({ background: "#dcd8d2" }).jpeg({ quality: 92 }).toBuffer();

/** A render still unfinished after this long has died with its server. */
const STALE_MS = 5 * 60 * 1000;

const oursIn = (sample: string) => [firstOutfit(sample)].flatMap((outfit) => (outfit ? asGarment(outfit) : []));
const HEAD_TO_TOE: Category[] = ["outerwear", "top", "one_piece", "bottom", "shoes", "accessory"];
/** After this many tries at a cut-out, the photo stays as it is. */
const MAX_CUTOUTS = 3;
const MAX_VIEWS = 3;
/** More faces than this in one picture and they start to blend. */
export const MOST_TOGETHER = 3;
const MAX_TOGETHERS = 20;
/** Suggestions turned down that still count. */
const MOST_NOES = 200;
/** Friends' pieces tried on but not asked for. */
const MOST_TRIED = 24;
const MAX_EVENTS = 12;
export const MOST_PARTS = 8;
export const MOST_GUESTS = 11;
const MOST_IN_POLL = 4;
/** Work, gym, dinner, and one to spare. */
const MOST_A_DAY = 4;
const MOST_VOTES = 200;
/** A vote is for tonight's outfit, so its link runs out after a week. */
const pollCutoff = () => new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
const MAX_ATTEMPTS_TOGETHER = 3;
const friendUrl = (friendId: string, photoId: string, size: PhotoSize) => `/people/${friendId}/photos/${photoId}/${size}`;

export type CutoutState = "none" | "working" | "done" | "failed";
export type GarmentDetails = {
  name: string;
  category: Category;
  type: string | null;
  wornBy: WornBy | null;
  colour: string | null;
  brand: string | null;
  size: string | null;
  price: string | null;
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
  price: string | null;
  /** The detail and the brand together, for a single line. */
  note: string;
  imageUrl: string;
  /** True when the picture is just the cloth. False when it's a photo with a background. */
  isCutout: boolean;
  cutout: CutoutState;
  /** On the wishlist, or a friend's piece being tried on. Not in the closet yet. */
  wished: boolean;
  /** A word on its hanger, like "Wishlist" or "Maya's". */
  tag: string | null;
};
export type Wish = Garment & { sourceUrl: string | null; /** Set when it's a friend's. */ owner: { id: string; name: string } | null };
/** What they're taking on a trip, with what has left the closet since taken out. */
export type Suitcase = { looks: string[][]; garmentIds: string[]; packed: string[] };
export type Loan = {
  id: string;
  state: "asked" | "lent";
  /** Whether it's this person's piece, or the one they're borrowing. */
  isMine: boolean;
  /** First name of the other person. */
  other: string;
  /** This person's own row for it: the piece itself, or the copy. */
  garmentId: string;
  name: string;
  imageUrl: string;
  until: Day | null;
};
/** Where a friend's piece is, for whoever is looking at it. */
export type Whereabouts = "home" | "asked" | "with-me" | "out";
export type FriendKind = (typeof friendship.$inferSelect)["kind"];
export type Friend = { id: string; name: string; kind: FriendKind };
export type Body = { imageUrl: string; isCutout: boolean; cutout: CutoutState; since: Date; onOpenai: boolean };
/** Who in the app can see a look. A partner counts as a bestie. */
export type Audience = (typeof render.$inferSelect)["audience"];
/** A look someone else chose to show this person. */
export type FriendLook = {
  id: string;
  friendId: string;
  friendName: string;
  name: string;
  imageUrl: string;
  thumbUrl: string;
  isCutout: boolean;
  madeAt: Date;
  loved: boolean;
};
export type EventSummary = {
  id: string;
  name: string;
  isMine: boolean;
  host: string;
  joined: boolean;
  /** First names of everyone who has joined. */
  guests: string[];
  parts: { name: string; day: Day | null }[];
};
/** A piece as others in the room see it. Without a cut-out there is no picture, since the photo can show a home. */
export type RoomPiece = StylePiece & { imageUrl: string | null };
export type EventRoom = {
  id: string;
  name: string;
  isMine: boolean;
  me: string;
  guests: { id: string; name: string; joined: boolean; isFriend: boolean }[];
  parts: { id: string; name: string; day: Day | null; occasion: string; outfits: { userId: string; pieces: RoomPiece[] }[] }[];
};
export type Together = {
  id: string;
  occasion: string;
  /** "gathering" until everyone has picked an outfit and agreed. */
  state: "gathering" | "ready" | "working" | "done" | "failed";
  isMine: boolean;
  /** First name of whoever started it. */
  starter: string;
  canMake: boolean;
  startedAt: Date;
  imageUrl: string | null;
  members: { id: string; name: string; isMe: boolean; ready: boolean }[];
  /** What this person picked. */
  mine: string[];
};
export type Look = {
  id: string;
  state: "working" | "done" | "failed";
  error: string | null;
  isSample: boolean;
  thumbUrl: string | null;
  imageUrl: string | null;
  isCutout: boolean;
  favourite: boolean;
  audience: Audience;
  madeAt: Date;
  /** Later than `madeAt` when it had to be tried again. */
  startedAt: Date;
  /** Every way they stand in it that faces us, the look itself first. The others have the id of their picture. */
  stances: { pose: string; id: string | null; imageUrl: string; thumbUrl: string }[];
  /** Whether the app may draw it in other poses by itself: once, and only if nobody has asked for some. */
  canPose: boolean;
  /** Being drawn in other poses. */
  posing: boolean;
  /** The secret part of its link, while it is being shared. */
  shareToken: string | null;
  /** False while it has a friend's piece in it that they haven't lent. No link, vote or sticker until then. */
  canSend: boolean;
  /** One of our outfits, from their first visit. `garments` then has that outfit, which isn't in their closet. */
  sample: string | null;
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
/** A friend's piece, tried on or given back. Nothing with it in goes outside the app. */
const isNotLent = (g: GarmentRow) => Boolean(g.lentBy) && g.wished;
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
  price: g.price,
  note: [detailOf(g), g.brand].filter(Boolean).join(", "),
  imageUrl: url(g.cutoutId ?? g.photoId, "thumb"),
  isCutout: Boolean(g.cutoutId),
  cutout: cutoutState(g),
  wished: g.wished,
  tag: g.lentBy ? "Borrowed" : g.wished ? "Wishlist" : null,
});
const toWish = (g: GarmentRow, url = photoUrl): Wish => ({
  ...toGarment(g, url),
  sourceUrl: g.sourceUrl,
  owner: null,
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

  /** For queries that join the owner's row for the person looking: whether the look's audience takes them in. */
  const audienceIncludes = or(
    eq(render.audience, "friends"),
    and(eq(render.audience, "besties"), inArray(friendship.kind, ["bestie", "partner"])),
  );

  type TogetherRow = typeof together.$inferSelect;
  /** The ones this person is in, or only those someone else is in too. */
  async function sharedTogethers(otherId?: string): Promise<TogetherRow[]> {
    const rows = await db()
      .select({ look: together })
      .from(together)
      .innerJoin(togetherMember, eq(togetherMember.togetherId, together.id))
      .where(inArray(togetherMember.userId, otherId ? [userId, otherId] : [userId]))
      .groupBy(together.id)
      .having(sql`count(*) = ${otherId ? 2 : 1}`);
    return rows.map((row) => row.look);
  }
  async function deleteTogethers(looks: TogetherRow[]) {
    if (!looks.length) return;
    await db().delete(together).where(inArray(together.id, looks.map((l) => l.id)));
    await Promise.all(looks.map((l) => l.photoId && deletePhoto(l.userId, l.photoId)));
  }

  const isMyOwn = isNull(garment.lentBy);
  const allLent = sql`cardinality(${render.notLent}) = 0`;

  /** Everything asked for or lent, either way. */
  async function loanRows() {
    const [owner, borrower] = [alias(user, "owner"), alias(user, "borrower")];
    return db()
      .select({ loan, piece: garment, owner: { id: owner.id, name: owner.name }, borrower: { id: borrower.id, name: borrower.name } })
      .from(loan)
      .innerJoin(garment, eq(garment.id, loan.garmentId))
      .innerJoin(owner, eq(owner.id, garment.userId))
      .innerJoin(borrower, eq(borrower.id, loan.borrowerId))
      .where(or(eq(garment.userId, userId), eq(loan.borrowerId, userId)))
      .orderBy(loan.until, loan.createdAt);
  }

  /** Takes copies of someone's clothes out of the closets they're in, pictures and all. */
  async function takeBack(where: SQL | undefined) {
    await deleteFiles(await db().delete(garment).where(and(not(isMyOwn), where)).returning());
  }
  const deleteFiles = (rows: GarmentRow[]) =>
    Promise.all(rows.flatMap((g) => [g.photoId, g.cutoutId].map((id) => id && deletePhoto(g.userId, id))));

  // Both tables have the same photo and cut-out columns, and those are all this touches.
  const cutoutPlace = (target: CutoutTarget) =>
    target === "body"
      ? { table: bodyPhoto as unknown as typeof garment, where: mine.body }
      : { table: garment, where: and(mine.garment, isMyOwn, eq(garment.id, target.garmentId)) };

  return {
    userId,
    /** What hangs in this person's closet: their own, and what a friend has lent them. */
    async garments(): Promise<Garment[]> {
      const [rows, loans] = await Promise.all([garmentsWhere(), loanRows()]);
      const tags = new Map<string, string>();
      for (const { loan, owner, borrower } of loans) {
        if (!loan.lentAt) continue;
        if (owner.id === userId) tags.set(loan.garmentId, `With ${firstName(borrower.name)}`);
        else tags.set(loan.copyId, `${firstName(owner.name)}’s`);
      }
      return rows.filter((g) => !g.wished).map((g) => ({ ...toGarment(g), tag: tags.get(g.id) ?? null }));
    },

    async wishes() {
      return (await garmentsWhere()).filter((g) => g.wished && !g.lentBy).map((g) => toWish(g));
    },

    /** Something that isn't theirs yet, to style with what is: a wish, or a friend's piece. */
    async notYetMine(id: string): Promise<Wish | null> {
      const [row] = await garmentsWhere([id]);
      if (!row?.wished) return null;
      if (!row.lentBy) return toWish(row);
      const [owner] = await db().select({ id: user.id, name: user.name }).from(user).where(eq(user.id, row.lentBy));
      const name = firstName(owner.name);
      return { ...toWish(row), tag: `${name}’s`, owner: { id: owner.id, name } };
    },

    // ---- Borrowing. ----

    /** Copies a friend's cut-out in here to try on. Null when it isn't a friend's, or has no cut-out to copy. */
    async tryPiece(friendId: string, garmentId: string) {
      const [piece] = await db()
        .select({ row: garment })
        .from(garment)
        .innerJoin(friendship, and(eq(friendship.userId, userId), eq(friendship.friendId, garment.userId)))
        .where(and(eq(garment.id, garmentId), eq(garment.userId, friendId), eq(garment.wished, false), isMyOwn));
      if (!piece?.row.cutoutId) return null;
      const had = () =>
        db()
          .select({ id: loan.id, copyId: loan.copyId })
          .from(loan)
          .where(and(eq(loan.garmentId, garmentId), eq(loan.borrowerId, userId)))
          .then(([row]) => row);
      const before = await had();
      if (before) return before;
      const webp = await readPhoto(friendId, piece.row.cutoutId, "cutout");
      if (!webp) return null;

      // The oldest one only tried on makes room, so this never grows without end.
      const tried = await db()
        .select({ copyId: loan.copyId })
        .from(loan)
        .where(
          and(
            eq(loan.borrowerId, userId),
            isNull(loan.askedAt),
            isNull(loan.lentAt),
            // Looks keep what they were made with.
            notExists(db().select({ id: renderGarment.garmentId }).from(renderGarment).where(eq(renderGarment.garmentId, loan.copyId))),
          ),
        )
        .orderBy(desc(loan.createdAt))
        .offset(MOST_TRIED - 1);
      if (tried.length) await takeBack(and(mine.garment, inArray(garment.id, tried.map((t) => t.copyId))));

      const { name, category, type, wornBy, swatches, colour, brand, size } = piece.row;
      const [photoId, cutoutId] = await Promise.all([savePhoto(userId, await flatten(webp)), saveCutout(userId, webp)]);
      try {
        const made = await db().transaction(async (tx) => {
          // Held until this is done, so a friendship or a piece that's just ending can't leave a copy behind.
          const [still] = await tx
            .select({ id: garment.id })
            .from(garment)
            .innerJoin(friendship, and(eq(friendship.userId, userId), eq(friendship.friendId, garment.userId)))
            .where(and(eq(garment.id, garmentId), eq(garment.wished, false)))
            .for("share");
          if (!still) return null;
          const [copy] = await tx
            .insert(garment)
            .values({
              ...{ userId, photoId, cutoutId, name, category, type, wornBy, swatches, colour, brand, size },
              ...{ wished: true, lentBy: friendId, cutoutStatus: "done", cutoutStartedAt: new Date(), cutoutAttempts: MAX_CUTOUTS },
            })
            .returning();
          const [row] = await tx.insert(loan).values({ garmentId, borrowerId: userId, copyId: copy.id }).returning();
          return { id: row.id, copyId: copy.id };
        });
        if (!made) await Promise.all([photoId, cutoutId].map((id) => deletePhoto(userId, id)));
        return made;
      } catch (error) {
        await Promise.all([photoId, cutoutId].map((id) => deletePhoto(userId, id)));
        const theirs = await had(); // A double tap got here first.
        if (theirs) return theirs;
        throw error;
      }
    },

    async askToBorrow(friendId: string, garmentId: string, until: Day | null) {
      const tried = await this.tryPiece(friendId, garmentId);
      if (!tried) return false;
      await db()
        .update(loan)
        .set({ askedAt: new Date(), until })
        .where(and(eq(loan.id, tried.id), eq(loan.borrowerId, userId), isNull(loan.lentAt)));
      return true;
    },

    async loans(): Promise<Loan[]> {
      const rows = (await loanRows()).filter(({ loan }) => loan.askedAt);
      const copies = rows.length ? await garmentsWhere(rows.map((r) => r.loan.copyId)) : [];
      return rows.flatMap(({ loan, piece, owner, borrower }) => {
        const isMine = owner.id === userId;
        const shown = isMine ? piece : copies.find((c) => c.id === loan.copyId);
        if (!shown) return [];
        return {
          id: loan.id,
          state: loan.lentAt ? "lent" : "asked",
          isMine,
          other: firstName((isMine ? borrower : owner).name),
          garmentId: shown.id,
          name: shown.name,
          imageUrl: photoUrl(shown.cutoutId ?? shown.photoId, "thumb"),
          until: loan.until,
        } satisfies Loan;
      });
    },

    /** Only the owner can say yes, once it was asked for, and only while nobody else has it. */
    async lend(loanId: string) {
      const theirs = db().select({ id: garment.id }).from(garment).where(mine.garment);
      const others = alias(loan, "others");
      const out = db().select({ id: others.id }).from(others).where(and(eq(others.garmentId, loan.garmentId), not(isNull(others.lentAt))));
      return db().transaction(async (tx) => {
        const [row] = await tx
          .update(loan)
          .set({ lentAt: new Date() })
          .where(and(eq(loan.id, loanId), inArray(loan.garmentId, theirs), not(isNull(loan.askedAt)), notExists(out)))
          .returning();
        if (row) {
          await tx.update(garment).set({ wished: false, createdAt: new Date() }).where(eq(garment.id, row.copyId));
          // Looks they made while trying it on may have a link now too.
          await tx
            .update(render)
            .set({ notLent: sql`array_remove(${render.notLent}, ${row.copyId}::uuid)` })
            .where(and(eq(render.userId, row.borrowerId), sql`${row.copyId}::uuid = any(${render.notLent})`));
        }
        return Boolean(row);
      });
    },

    /** "Not this time", "never mind" or "it's back". The copy stays to try on, so looks made with it don't break. */
    async endLoan(loanId: string) {
      const theirs = db().select({ id: garment.id }).from(garment).where(mine.garment);
      await db().transaction(async (tx) => {
        const [row] = await tx
          .update(loan)
          .set({ askedAt: null, lentAt: null, until: null })
          .where(and(eq(loan.id, loanId), or(eq(loan.borrowerId, userId), inArray(loan.garmentId, theirs))))
          .returning();
        if (row) await tx.update(garment).set({ wished: true }).where(eq(garment.id, row.copyId));
      });
    },

    /** Moves a piece from the wishlist to the closet. False when it wasn't on the wishlist. */
    async gotWish(id: string) {
      const rows = await db()
        .update(garment)
        .set({ wished: false, createdAt: new Date() })
        .where(and(mine.garment, isMyOwn, eq(garment.id, id), eq(garment.wished, true)))
        .returning({ id: garment.id });
      return rows.length > 0;
    },

    async garmentCount() {
      const [row] = await db().select({ n: count() }).from(garment).where(and(mine.garment, isMyOwn));
      return row.n;
    },

    async addGarment(
      details: Partial<GarmentDetails> &
        Pick<GarmentDetails, "name" | "category"> & { wished?: boolean },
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

    /** A piece that only exists as a cut-out, because the photo it came from isn't kept. */
    async addDrawnGarment(details: Pick<GarmentDetails, "name" | "category" | "type" | "wornBy" | "colour">, webp: Buffer) {
      const [photoId, cutoutId] = await Promise.all([savePhoto(userId, await flatten(webp)), saveCutout(userId, webp)]);
      try {
        await db()
          .insert(garment)
          .values({ ...details, userId, photoId, cutoutId, cutoutStatus: "done", cutoutStartedAt: new Date(), cutoutAttempts: 1 });
      } catch (error) {
        await Promise.all([photoId, cutoutId].map((id) => deletePhoto(userId, id)));
        throw error;
      }
    },

    /** Everything the edit screen shows about one piece. */
    async garment(id: string) {
      const [row] = await garmentsWhere([id]);
      if (!row) return null;
      const { name, category, type, wornBy, colour, brand, size, price, sourceUrl } = row;
      return {
        ...toGarment(row),
        isBorrowed: Boolean(row.lentBy),
        thumbUrl: photoUrl(row.cutoutId ?? row.photoId, "thumb"),
        imageUrl: row.cutoutId ? photoUrl(row.cutoutId, "cutout") : photoUrl(row.photoId, "full"),
        canRetry: row.cutoutAttempts < MAX_CUTOUTS,
        details: { name, category, type, wornBy, colour, brand, size, price, sourceUrl } satisfies GarmentDetails,
      };
    },

    /** Pieces nobody has given a type yet, with the photo to work it out from. Oldest first, wishes included. */
    async untidy(limit: number) {
      return db()
        .select()
        .from(garment)
        .where(and(mine.garment, isMyOwn, isNull(garment.type)))
        .orderBy(garment.createdAt)
        .limit(limit);
    },

    /** A year of what they wore, and everything planned. */
    async diary(): Promise<Entry[]> {
      return db()
        .select({ id: diary.id, day: diary.day, garmentIds: diary.garmentIds, lookId: diary.lookId })
        .from(diary)
        .where(and(eq(diary.userId, userId), gte(diary.day, addDays(dayOf(new Date()), -400))))
        .orderBy(diary.day, diary.createdAt);
    },

    /** What's in those days, even a borrowed piece that has gone back since. */
    async diaryPieces(entries: Entry[]): Promise<Garment[]> {
      const ids = [...new Set(entries.flatMap((e) => e.garmentIds))];
      return ids.length ? (await garmentsWhere(ids)).map((g) => toGarment(g)) : [];
    },

    /** False when a piece isn't theirs, or the day is already full. The same outfit twice in a day counts once. */
    async wear(garmentIds: string[], day: Day, lookId: string | null) {
      const ids = [...new Set(garmentIds)].sort();
      const own = ids.length ? await garmentsWhere(ids) : [];
      if (!own.length || own.length !== ids.length || own.some((g) => g.wished)) return false;
      const that = await db()
        .select()
        .from(diary)
        .where(and(eq(diary.userId, userId), eq(diary.day, day)));
      if (that.some((entry) => entry.garmentIds.join() === ids.join())) return true;
      if (that.length >= MOST_A_DAY) return false;
      const [look] = lookId ? await db().select({ id: render.id }).from(render).where(and(mine.render, eq(render.id, lookId))) : [];
      await db().insert(diary).values({ userId, day, garmentIds: ids, lookId: look?.id ?? null });
      return true;
    },

    async unwear(entryId: string) {
      await db()
        .delete(diary)
        .where(and(eq(diary.userId, userId), eq(diary.id, entryId)));
    },

    async suitcase(): Promise<Suitcase | null> {
      const [row] = await db().select().from(suitcase).where(eq(suitcase.userId, userId));
      if (!row) return null;
      const still = new Set((await garmentsWhere(row.garmentIds)).filter((g) => !g.wished).map((g) => g.id));
      const here = (ids: string[]) => ids.filter((id) => still.has(id));
      // A look that has lost a piece isn't the look they chose, but the rest of it is still coming along.
      return still.size
        ? { looks: row.looks.filter((ids) => ids.every((id) => still.has(id))), garmentIds: here(row.garmentIds), packed: here(row.packed) }
        : null;
    },

    /** Starts a new suitcase, or changes the one there is. What was already in it and is still coming stays ticked. */
    async packSuitcase(looks: string[][], extras: string[]) {
      const garmentIds = [...new Set([...looks.flat(), ...extras])];
      const own = garmentIds.length ? await garmentsWhere(garmentIds) : [];
      if (!own.length || own.length !== garmentIds.length || own.some((g) => g.wished)) return false;
      const packed = ((await this.suitcase())?.packed ?? []).filter((id) => garmentIds.includes(id));
      const next = { looks, garmentIds, packed, at: new Date() };
      await db().insert(suitcase).values({ userId, ...next }).onConflictDoUpdate({ target: suitcase.userId, set: next });
      return true;
    },

    /** Ticks one piece off, or takes it out again. */
    async tickPacked(garmentId: string, inside: boolean) {
      await db()
        .update(suitcase)
        .set({
          packed: inside
            ? sql`array_append(array_remove(${suitcase.packed}, ${garmentId}::uuid), ${garmentId}::uuid)`
            : sql`array_remove(${suitcase.packed}, ${garmentId}::uuid)`,
        })
        .where(and(eq(suitcase.userId, userId), sql`${garmentId}::uuid = any(${suitcase.garmentIds})`));
    },

    async emptySuitcase() {
      await db().delete(suitcase).where(eq(suitcase.userId, userId));
    },

    /** What they've shown they like: hearts, outfits worn more than once, and suggestions turned down. */
    async opinions(): Promise<Opinions> {
      const [hearted, worn, no] = await Promise.all([
        db()
          .select({ ids: sql<string[]>`array_agg(${renderGarment.garmentId}::text)` })
          .from(render)
          .innerJoin(renderGarment, eq(renderGarment.renderId, render.id))
          .where(and(mine.render, render.favourite))
          .groupBy(render.id),
        this.diary(),
        db().select({ ids: turnedDown.garmentIds }).from(turnedDown).where(eq(turnedDown.userId, userId)).orderBy(desc(turnedDown.at)).limit(MOST_NOES),
      ]);
      const today = dayOf(new Date());
      const outfits = worn.filter((e) => e.day <= today).map((e) => [...e.garmentIds].sort().join());
      const again = [...new Set(outfits.filter((o, i) => outfits.indexOf(o) !== i))].map((o) => o.split(","));
      return { liked: [...hearted.map((h) => h.ids), ...again], disliked: no.map((n) => n.ids) };
    },

    /** Returns its id, for changing their mind. Null when a piece isn't theirs. */
    async turnDown(garmentIds: string[]) {
      const own = garmentIds.length ? await garmentsWhere(garmentIds) : [];
      if (!own.length || own.length !== new Set(garmentIds).size) return null;
      const [row] = await db().insert(turnedDown).values({ userId, garmentIds }).returning();
      // Only the latest count, so there's no use in keeping more.
      const old = db().select({ id: turnedDown.id }).from(turnedDown).where(eq(turnedDown.userId, userId)).orderBy(desc(turnedDown.at)).offset(MOST_NOES);
      await db().delete(turnedDown).where(inArray(turnedDown.id, old));
      return row.id;
    },

    async takeBackNo(id: string) {
      await db().delete(turnedDown).where(and(eq(turnedDown.userId, userId), eq(turnedDown.id, id)));
    },

    async measured(): Promise<Measured | null> {
      const [row] = await db().select().from(measurements).where(eq(measurements.userId, userId));
      if (!row) return null;
      const { height, chest, waist, hips, foot, section, fit } = row;
      return { height, chest, waist, hips, foot, section, fit };
    },

    async setMeasured(next: Measured | null) {
      if (!next) await db().delete(measurements).where(eq(measurements.userId, userId));
      else
        await db()
          .insert(measurements)
          .values({ ...next, userId })
          .onConflictDoUpdate({ target: measurements.userId, set: next });
    },

    /** Sizes of what they own, for working out what to buy. */
    async ownedSizes(): Promise<Owned[]> {
      return db()
        .select({ category: garment.category, brand: garment.brand, size: garment.size })
        .from(garment)
        .where(and(mine.garment, isMyOwn, not(garment.wished), not(isNull(garment.size))));
    },

    /** Whose section most of their clothes come from. Null until there are enough to say. */
    async mostlyFor() {
      const rows = await db()
        .select({ wornBy: garment.wornBy, n: count() })
        .from(garment)
        .where(and(mine.garment, isMyOwn, inArray(garment.wornBy, ["men", "women"])))
        .groupBy(garment.wornBy);
      const all = rows.reduce((sum, row) => sum + row.n, 0);
      const most = rows.find((row) => row.n >= 3 && row.n / all >= 0.75)?.wornBy;
      return most === "men" || most === "women" ? most : null;
    },

    /** Everything they could wear today, as the style engine sees it. Measures the colours of anything new on the way. */
    async styleCloset(): Promise<StylePiece[]> {
      return (await this.stylePieces()).flatMap(({ wished, ...piece }) => (wished ? [] : piece));
    },

    /** The same with wishes and friends' pieces being tried on, to see what those would go with. */
    async stylePieces(): Promise<(StylePiece & { wished: boolean; borrowed: boolean })[]> {
      const [all, loans] = await Promise.all([garmentsWhere(), loanRows()]);
      const out = loans.flatMap(({ loan }) => (loan.lentAt ? loan.garmentId : []));
      const rows = all.filter((g) => !out.includes(g.id));
      const unmeasured = rows.filter((g) => g.cutoutId && !g.swatches).slice(0, 40);
      await Promise.all(
        unmeasured.map(async (g) => {
          const cutout = await readPhoto(userId, g.cutoutId!, "cutout");
          if (!cutout) return;
          g.swatches = await measureColours(cutout);
          await db()
            .update(garment)
            .set({ swatches: g.swatches })
            .where(and(mine.garment, eq(garment.id, g.id), eq(garment.cutoutId, g.cutoutId!)));
        }),
      );
      return rows.map(({ id, name, category, type, colour, swatches, wished, lentBy }) => ({
        ...{ id, name, category, type, colour, swatches, wished },
        borrowed: Boolean(lentBy),
      }));
    },

    async untidyCount() {
      const [row] = await db()
        .select({ n: count() })
        .from(garment)
        .where(and(mine.garment, isMyOwn, isNull(garment.type)));
      return row.n;
    },

    async updateGarment(id: string, details: GarmentDetails) {
      await db()
        .update(garment)
        .set(details)
        .where(and(mine.garment, isMyOwn, eq(garment.id, id)));
    },

    /** Only their own. A friend's goes back with `endLoan`. */
    async removeGarment(id: string) {
      const gone = await db().transaction(async (tx) => {
        const [own] = await tx.select({ id: garment.id }).from(garment).where(and(mine.garment, isMyOwn, eq(garment.id, id))).for("update");
        if (!own) return [];
        const copies = await tx
          .delete(garment)
          .where(and(not(isMyOwn), inArray(garment.id, tx.select({ id: loan.copyId }).from(loan).where(eq(loan.garmentId, id)))))
          .returning();
        return [...copies, ...(await tx.delete(garment).where(eq(garment.id, id)).returning())];
      });
      await deleteFiles(gone);
    },

    /** What still shows its background: never cut out, or it failed and is worth another try. */
    async uncut(): Promise<CutoutTarget[]> {
      const [pieces, [body]] = await Promise.all([
        garmentsWhere(),
        db().select().from(bodyPhoto).where(mine.body),
      ]);
      return [
        ...(body && isUncut(body) ? (["body"] as const) : []),
        ...pieces.filter((g) => !g.wished && !g.lentBy && isUncut(g)).map((g) => ({ garmentId: g.id })),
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
        // New picture, new colours. They're measured the next time someone wants to know.
        .set({ cutoutId, cutoutStatus: "done", ...(target !== "body" && { swatches: null }) })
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
      if (!before?.cutoutId || before.lentBy) return;
      await db()
        .update(garment)
        .set({ cutoutId: null, cutoutStatus: null, swatches: null })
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
        onOpenai: row.onOpenai,
      };
    },

    async allowOpenai(allowed: boolean) {
      await db().update(bodyPhoto).set({ onOpenai: allowed }).where(mine.body);
    },

    async setBodyPhoto(jpeg: Buffer, onOpenai: boolean) {
      const [previous] = await db().select().from(bodyPhoto).where(mine.body);
      const photoId = await savePhoto(userId, jpeg);
      const next = {
        photoId,
        consentedAt: new Date(),
        onOpenai,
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
      return { bodyPhotoId: body?.photoId ?? null, openaiAllowed: body?.onOpenai ?? false, garments };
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
      const views = await db()
        .select()
        .from(lookView)
        .where(and(mine.view, inArray(lookView.renderId, rows.map((r) => r.id))));
      /** The extra ones that face the camera and stand: not from the side or behind, and not on a stool. */
      const standing = (renderId: string) =>
        views
          .filter((v) => v.renderId === renderId)
          .sort((a, b) => a.kind.localeCompare(b.kind)) // Poses before turns.
          .flatMap((v) => {
            const poses = v.kind === "turn" ? ["turned"] : (v.poses ?? ["walking", "hip", "pocket"]);
            return (v.photoIds ?? []).slice(0, poses.length).map((id, i) => ({
              pose: poses[i],
              id,
              imageUrl: photoUrl(id, "cutout"),
              thumbUrl: photoUrl(id, "thumb"),
            }));
          });
      const posesOf = (renderId: string) => views.find((v) => v.renderId === renderId && v.kind === "poses");
      return rows.map((r) => ({
        id: r.id,
        state: r.status === "done" ? "done" : r.status === "failed" || isStale(r) ? "failed" : "working",
        error: r.error,
        isSample: r.provider === "sample",
        thumbUrl: r.photoId && photoUrl(r.photoId, "thumb"),
        imageUrl: r.photoId && photoUrl(r.photoId, r.isCutout ? "cutout" : "full"),
        isCutout: r.isCutout,
        favourite: r.favourite,
        audience: r.audience,
        madeAt: r.createdAt,
        startedAt: r.startedAt,
        stances:
          r.status === "done" && r.photoId
            ? [
                {
                  pose: r.pose ?? "photo",
                  id: null,
                  imageUrl: photoUrl(r.photoId, r.isCutout ? "cutout" : "full"),
                  thumbUrl: photoUrl(r.photoId, "thumb"),
                },
                ...standing(r.id),
              ]
            : [],
        canPose: r.status === "done" && r.isCutout && r.provider !== "sample" && !r.sample && !posesOf(r.id),
        posing: views.some((v) => v.renderId === r.id && v.kind === "poses" && v.status === "running" && !isStale(v)),
        shareToken: r.shareToken,
        canSend: !r.notLent.length,
        sample: r.sample,
        garments: r.sample
          ? oursIn(r.sample)
          : worn
              .filter((w) => w.renderId === r.id)
              .map((w) => toGarment(w.garment))
              .sort((x, y) => HEAD_TO_TOE.indexOf(x.category) - HEAD_TO_TOE.indexOf(y.category)),
      }));
    },

    async setAudience(id: string, audience: Audience) {
      await db()
        .update(render)
        .set({ audience })
        .where(and(mine.render, eq(render.id, id)));
    },

    /** First names of who loved a look of theirs, as long as they can still see it. */
    async lovedBy(id: string) {
      const rows = await db()
        .select({ name: user.name })
        .from(lookLove)
        .innerJoin(render, and(eq(render.id, lookLove.renderId), mine.render))
        .innerJoin(friendship, and(eq(friendship.userId, userId), eq(friendship.friendId, lookLove.userId)))
        .innerJoin(user, eq(user.id, lookLove.userId))
        .where(and(eq(lookLove.renderId, id), audienceIncludes))
        .orderBy(lookLove.at);
      return rows.map((row) => firstName(row.name));
    },

    /** Looks others chose to show this person, newest first. The owner's own row for them decides, not theirs. */
    async friendLooks(friendId?: string): Promise<FriendLook[]> {
      const rows = await db()
        .select({ look: render, owner: user.name, loved: lookLove.userId })
        .from(render)
        .innerJoin(friendship, and(eq(friendship.userId, render.userId), eq(friendship.friendId, userId)))
        .innerJoin(user, eq(user.id, render.userId))
        .leftJoin(lookLove, and(eq(lookLove.renderId, render.id), eq(lookLove.userId, userId)))
        .where(and(friendId ? eq(render.userId, friendId) : undefined, eq(render.status, "done"), audienceIncludes))
        .orderBy(desc(render.createdAt))
        .limit(60);
      if (!rows.length) return [];
      const worn = await db()
        .select({ renderId: renderGarment.renderId, name: garment.name, category: garment.category })
        .from(renderGarment)
        .innerJoin(garment, eq(garment.id, renderGarment.garmentId))
        .where(inArray(renderGarment.renderId, rows.map((r) => r.look.id)));
      return rows.flatMap(({ look, owner, loved }) => {
        if (!look.photoId) return [];
        const url = (size: PhotoSize) => friendUrl(look.userId, look.photoId!, size);
        const pieces = look.sample
          ? oursIn(look.sample)
          : worn
              .filter((w) => w.renderId === look.id)
              .sort((x, y) => HEAD_TO_TOE.indexOf(x.category) - HEAD_TO_TOE.indexOf(y.category));
        return {
          id: look.id,
          friendId: look.userId,
          friendName: firstName(owner),
          name: lookName(pieces),
          imageUrl: url(look.isCutout ? "cutout" : "full"),
          thumbUrl: url("thumb"),
          isCutout: look.isCutout,
          madeAt: look.createdAt,
          loved: Boolean(loved),
        };
      });
    },

    /** Only for looks this person can see. */
    async loveLook(id: string, loved: boolean) {
      if (!loved) {
        await db()
          .delete(lookLove)
          .where(and(eq(lookLove.renderId, id), eq(lookLove.userId, userId)));
        return;
      }
      if ((await this.friendLooks()).some((look) => look.id === id))
        await db().insert(lookLove).values({ renderId: id, userId }).onConflictDoNothing();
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

    /** Puts finished looks to a vote. Asking about the same ones again gives the same link, with its votes. */
    async startPoll(lookIds: string[]) {
      const ids = [...new Set(lookIds)].sort();
      if (ids.length < 2 || ids.length > MOST_IN_POLL) return null;
      const finished = await db()
        .select({ id: render.id })
        .from(render)
        .where(and(mine.render, inArray(render.id, ids), eq(render.status, "done"), allLent));
      if (finished.length !== ids.length) return null;
      const already = await this.pollResults(ids);
      if (already) return already.token;
      const token = randomBytes(18).toString("base64url");
      await db().insert(poll).values({ userId, token, renderIds: ids });
      return token;
    },

    /** How the vote on exactly these looks is going, or null when it isn't running. */
    async pollResults(lookIds: string[]) {
      const ids = [...new Set(lookIds)].sort();
      const [row] = await db()
        .select()
        .from(poll)
        .where(and(eq(poll.userId, userId), sql`${poll.renderIds} = ${sql.param(ids, poll.renderIds)}`, gt(poll.createdAt, pollCutoff())));
      if (!row) return null;
      const votes = await db().select().from(pollVote).where(eq(pollVote.pollId, row.id)).orderBy(pollVote.at);
      return {
        token: row.token,
        votes: Object.fromEntries(
          ids.map((id) => {
            const own = votes.filter((v) => v.renderId === id);
            return [id, { n: own.length, names: own.flatMap((v) => v.name ?? []) }];
          }),
        ) as Record<string, { n: number; names: string[] }>,
      };
    },

    /** The link stops working and the votes go. */
    async stopPoll(token: string) {
      await db()
        .delete(poll)
        .where(and(eq(poll.userId, userId), eq(poll.token, token)));
    },

    /** Starts sharing a finished look, or returns the link it already has. */
    async shareLook(id: string) {
      const token = randomBytes(18).toString("base64url");
      const [row] = await db()
        .update(render)
        .set({ shareToken: sql`coalesce(${render.shareToken}, ${token})` })
        .where(and(mine.render, eq(render.id, id), eq(render.status, "done"), allLent))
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
        // A set nobody asked for that didn't work out isn't worth telling them about.
        const unseen = !row || (row.onUs && row.attempts === 1 && !row.photoIds && (row.status === "failed" || isStale(row)));
        const state = unseen ? "none" : row.status === "done" ? "done" : row.status === "failed" || isStale(row) ? "failed" : "working";
        return {
          kind,
          state,
          canMake: state !== "working" && (row?.attempts ?? 0) < MAX_VIEWS,
          pictures: (row?.photoIds ?? []).map((id, i) => ({
            id,
            name: POSES.find((pose) => pose.id === row?.poses?.[i])?.name ?? VIEWS[kind].names[i],
            imageUrl: photoUrl(id, "cutout"),
            thumbUrl: photoUrl(id, "thumb"),
          })),
        };
      });
    },

    /** The picture to work from, or null when this look can't have views, they're being made, or it was tried too often. */
    async startViews(lookId: string, kind: ViewKind, onUs = false) {
      const [look] = await db()
        .select({ photoId: render.photoId })
        .from(render)
        .where(and(mine.render, eq(render.id, lookId), eq(render.status, "done"), render.isCutout));
      if (!look?.photoId) return null;
      const [row] = await db()
        .insert(lookView)
        .values({ userId, renderId: lookId, kind, onUs })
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

    async finishViews(lookId: string, kind: ViewKind, pictures: Buffer[], poses: PoseId[] | null = null) {
      const place = and(mine.view, eq(lookView.renderId, lookId), eq(lookView.kind, kind));
      const [before] = await db().select({ photoIds: lookView.photoIds }).from(lookView).where(place);
      const photoIds = await Promise.all(pictures.map((picture) => saveCutout(userId, picture)));
      const [row] = await db().update(lookView).set({ photoIds, poses, status: "done" }).where(place).returning();
      // Gone in the meantime, along with the account: keep nothing.
      const unwanted = row ? (before?.photoIds ?? []) : photoIds;
      await Promise.all(unwanted.map((id) => deletePhoto(userId, id)));
    },

    /** Sets of poses the app started by itself since then. */
    async posedOnUs(since: Date) {
      const [row] = await db()
        .select({ n: count() })
        .from(lookView)
        .where(and(mine.view, lookView.onUs, gte(lookView.startedAt, since)));
      return row.n;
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
        .where(and(mine.render, eq(render.id, id), eq(render.status, "done"), allLent));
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
    async startRender(cacheKey: string, provider: string, garmentIds: string[], sample: string | null = null) {
      return db().transaction(async (tx) => {
        // Held until this is done, so a yes that comes in meanwhile finds this look and clears it.
        const notLent = await tx
          .select({ id: garment.id })
          .from(garment)
          .where(and(mine.garment, inArray(garment.id, garmentIds), not(isMyOwn), garment.wished))
          .for("share");
        const recent = await tx.select({ pose: render.pose }).from(render).where(mine.render).orderBy(desc(render.createdAt)).limit(POSES.length * 2);
        const [row] = await tx
          .insert(render)
          .values({ userId, cacheKey, provider, notLent: notLent.map((g) => g.id), sample, pose: sample ? anyOf(FIRST_POSES) : nextPose(recent.map((r) => r.pose ?? "photo")) })
          .onConflictDoNothing()
          .returning();
        if (!row) return null;
        if (garmentIds.length) await tx.insert(renderGarment).values(garmentIds.map((garmentId) => ({ userId, renderId: row.id, garmentId })));
        return row.id;
      });
    },

    /** Whether they've been dressed in one of our outfits before. The first time is on us. */
    async hasTriedOurs() {
      const [row] = await db().select({ n: count() }).from(render).where(and(mine.render, isNotNull(render.sample)));
      return row.n > 0;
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

    /** Returns how they should stand in it. */
    async markRunning(id: string) {
      const [row] = await db()
        .update(render)
        .set({ status: "running" })
        .where(and(mine.render, eq(render.id, id)))
        .returning({ pose: render.pose });
      return row?.pose ?? null;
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

    /** Keeps one of the engine's picks among the saved ideas. False when a piece isn't theirs. */
    async savePick(ask: Ask, pick: NewIdea) {
      const own = await garmentsWhere(pick.garmentIds);
      if (own.length !== pick.garmentIds.length) return false;
      await db().insert(idea).values({ ...pick, userId, ask, place: 0, saved: true });
      return true;
    },

    /** The cut-outs of an idea's clothes. Null when it isn't theirs, a piece has no cut-out, or a borrowed one has gone back. */
    async ideaCutouts(id: string) {
      const [row] = await db()
        .select({ garmentIds: idea.garmentIds })
        .from(idea)
        .where(and(eq(idea.userId, userId), eq(idea.id, id)));
      if (!row) return null;
      const worn = await garmentsWhere(row.garmentIds);
      if (worn.some(isNotLent)) return null;
      const pieces = await Promise.all(
        worn.map(async ({ category, cutoutId }) => ({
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

    /** What this person calls them, which decides which of this person's looks they can see. Theirs is up to them. */
    async setFriendKind(friendId: string, kind: FriendKind) {
      await db()
        .update(friendship)
        .set({ kind })
        .where(and(eq(friendship.userId, userId), eq(friendship.friendId, friendId)));
    },

    /** Ends it for both, straight away, along with any pictures they are in together. */
    async unfriend(friendId: string) {
      await deleteTogethers(await sharedTogethers(friendId));
      // First of all, so nothing new can be shared while the rest is tidied up.
      await db()
        .delete(friendship)
        .where(
          or(
            and(eq(friendship.userId, userId), eq(friendship.friendId, friendId)),
            and(eq(friendship.userId, friendId), eq(friendship.friendId, userId)),
          ),
        );
      await takeBack(
        or(and(mine.garment, eq(garment.lentBy, friendId)), and(eq(garment.userId, friendId), eq(garment.lentBy, userId))),
      );
      // Out of each other's rooms too. In somebody else's, both may stay.
      for (const [host, guest] of [
        [userId, friendId],
        [friendId, userId],
      ]) {
        const hosted = db().select({ id: event.id }).from(event).where(eq(event.userId, host));
        const parts = db().select({ id: eventPart.id }).from(eventPart).where(inArray(eventPart.eventId, hosted));
        await db().delete(eventOutfit).where(and(eq(eventOutfit.userId, guest), inArray(eventOutfit.partId, parts)));
        await db().delete(eventGuest).where(and(eq(eventGuest.userId, guest), inArray(eventGuest.eventId, hosted)));
      }
    },

    /** Null unless both people agreed to share. */
    async friendCloset(friendId: string) {
      const friend = (await this.friends()).find((f) => f.id === friendId);
      if (!friend) return null;
      // What they've borrowed is somebody else's to show.
      const [rows, loans] = await Promise.all([
        db()
          .select()
          .from(garment)
          .where(and(eq(garment.userId, friendId), isMyOwn))
          .orderBy(desc(garment.createdAt)),
        db()
          .select({ garmentId: loan.garmentId, borrowerId: loan.borrowerId, askedAt: loan.askedAt, lentAt: loan.lentAt })
          .from(loan)
          .innerJoin(garment, and(eq(garment.id, loan.garmentId), eq(garment.userId, friendId))),
      ]);
      const whereIs = (id: string): Whereabouts => {
        const of = loans.filter((l) => l.garmentId === id);
        const out = of.find((l) => l.lentAt);
        if (out) return out.borrowerId === userId ? "with-me" : "out";
        return of.some((l) => l.borrowerId === userId && l.askedAt) ? "asked" : "home";
      };
      const url = (photoId: string, size: PhotoSize) => friendUrl(friendId, photoId, size);
      return {
        ...friend,
        // What someone paid is their own business. A wish shows its price, since that's for buying it.
        garments: rows.filter((g) => !g.wished).map((g) => ({ ...toGarment(g, url), price: null, whereabouts: whereIs(g.id) })),
        wishes: rows.filter((g) => g.wished).map((g) => toWish(g, url)),
      };
    },

    /**
     * A friend's picture, only if it's of one of their clothes, or a look they chose to show. Once a piece has been cut out, its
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
            isMyOwn,
            or(eq(garment.cutoutId, photoId), and(isNull(garment.cutoutId), eq(garment.photoId, photoId))),
          ),
        )
        .limit(1);
      if (allowed) return readPhoto(friendId, photoId, size);
      const [shown] = await db()
        .select({ id: render.id })
        .from(render)
        .innerJoin(friendship, and(eq(friendship.userId, render.userId), eq(friendship.friendId, userId)))
        .where(
          and(eq(render.userId, friendId), eq(render.photoId, photoId), eq(render.status, "done"), audienceIncludes),
        )
        .limit(1);
      return shown ? readPhoto(friendId, photoId, size) : null;
    },

    // ---- Event rooms. Those who joined see what the others picked to wear, and nothing else of theirs. ----

    /** Null when someone asked isn't a friend, or there are too many rooms already. */
    async startEvent(name: string, parts: { name: string; occasion: string; day: Day | null }[], friendIds: string[]) {
      const known = (await this.friends()).map((f) => f.id);
      const others = [...new Set(friendIds)];
      if (!parts.length || parts.length > MOST_PARTS || others.length > MOST_GUESTS || !others.every((id) => known.includes(id))) return null;
      const [mineSoFar] = await db().select({ n: count() }).from(event).where(eq(event.userId, userId));
      if (mineSoFar.n >= MAX_EVENTS) return null;
      return db().transaction(async (tx) => {
        const [row] = await tx.insert(event).values({ userId, name }).returning();
        await tx.insert(eventPart).values(parts.map(({ name, occasion, day }, i) => ({ name, occasion, day, eventId: row.id, place: i })));
        await tx.insert(eventGuest).values([
          { eventId: row.id, userId, joinedAt: new Date() },
          ...others.map((id) => ({ eventId: row.id, userId: id })),
        ]);
        return row.id;
      });
    },

    /** Only the host. Parts with an id stay and keep their outfits, new ones are added, and the rest go. */
    async changeEvent(id: string, name: string, parts: { id?: string; name: string; occasion: string; day: Day | null }[]) {
      if (!parts.length || parts.length > MOST_PARTS) return false;
      return db().transaction(async (tx) => {
        const [own] = await tx.update(event).set({ name }).where(and(eq(event.id, id), eq(event.userId, userId))).returning();
        if (!own) return false;
        const before = (await tx.select({ id: eventPart.id }).from(eventPart).where(eq(eventPart.eventId, id))).map((p) => p.id);
        const gone = before.filter((was) => !parts.some((p) => p.id === was));
        if (gone.length) await tx.delete(eventPart).where(inArray(eventPart.id, gone));
        for (const [place, { id: partId, ...part }] of parts.entries()) {
          if (partId && before.includes(partId)) await tx.update(eventPart).set({ ...part, place }).where(eq(eventPart.id, partId));
          else await tx.insert(eventPart).values({ ...part, place, eventId: id });
        }
        return true;
      });
    },

    async events(): Promise<EventSummary[]> {
      const rows = await db()
        .select({ event, joinedAt: eventGuest.joinedAt, host: user.name })
        .from(event)
        .innerJoin(eventGuest, and(eq(eventGuest.eventId, event.id), eq(eventGuest.userId, userId)))
        .innerJoin(user, eq(user.id, event.userId))
        .orderBy(desc(event.createdAt));
      if (!rows.length) return [];
      const ids = rows.map((r) => r.event.id);
      const [guests, parts] = await Promise.all([
        db()
          .select({ eventId: eventGuest.eventId, name: user.name, joinedAt: eventGuest.joinedAt })
          .from(eventGuest)
          .innerJoin(user, eq(user.id, eventGuest.userId))
          .where(inArray(eventGuest.eventId, ids)),
        db().select().from(eventPart).where(inArray(eventPart.eventId, ids)).orderBy(eventPart.place),
      ]);
      return rows.map((r) => ({
        id: r.event.id,
        name: r.event.name,
        isMine: r.event.userId === userId,
        host: firstName(r.host),
        joined: Boolean(r.joinedAt),
        guests: guests.flatMap((g) => (g.eventId === r.event.id && g.joinedAt ? firstName(g.name) : [])),
        parts: parts.filter((p) => p.eventId === r.event.id).map(({ name, day }) => ({ name, day })),
      }));
    },

    async joinEvent(id: string) {
      const [row] = await db()
        .update(eventGuest)
        .set({ joinedAt: new Date() })
        .where(and(eq(eventGuest.eventId, id), eq(eventGuest.userId, userId)))
        .returning();
      return Boolean(row);
    },

    /** The host takes the whole room with them. Anyone else only takes themselves. */
    async leaveEvent(id: string) {
      const [own] = await db()
        .delete(event)
        .where(and(eq(event.id, id), eq(event.userId, userId)))
        .returning();
      if (own) return;
      const parts = db().select({ id: eventPart.id }).from(eventPart).where(eq(eventPart.eventId, id));
      await db().delete(eventOutfit).where(and(eq(eventOutfit.userId, userId), inArray(eventOutfit.partId, parts)));
      await db().delete(eventGuest).where(and(eq(eventGuest.eventId, id), eq(eventGuest.userId, userId)));
    },

    /** Only for the host, and only friends. */
    async askToEvent(id: string, friendId: string) {
      const [own] = await db().select({ id: event.id }).from(event).where(and(eq(event.id, id), eq(event.userId, userId)));
      if (!own || !(await this.friends()).some((f) => f.id === friendId)) return false;
      const [{ n }] = await db().select({ n: count() }).from(eventGuest).where(eq(eventGuest.eventId, id));
      if (n > MOST_GUESTS) return false;
      await db().insert(eventGuest).values({ eventId: id, userId: friendId }).onConflictDoNothing();
      return true;
    },

    /** Null unless this person has joined. */
    async eventRoom(id: string): Promise<EventRoom | null> {
      const [row] = await db()
        .select({ event })
        .from(event)
        .innerJoin(eventGuest, and(eq(eventGuest.eventId, event.id), eq(eventGuest.userId, userId), not(isNull(eventGuest.joinedAt))))
        .where(eq(event.id, id));
      if (!row) return null;
      const [guests, parts, friends] = await Promise.all([
        db()
          .select({ id: user.id, name: user.name, joinedAt: eventGuest.joinedAt })
          .from(eventGuest)
          .innerJoin(user, eq(user.id, eventGuest.userId))
          .where(eq(eventGuest.eventId, id)),
        db().select().from(eventPart).where(eq(eventPart.eventId, id)).orderBy(eventPart.place),
        this.friends(),
      ]);
      const outfits = parts.length
        ? await db().select().from(eventOutfit).where(inArray(eventOutfit.partId, parts.map((p) => p.id)))
        : [];
      const joined = guests.filter((g) => g.joinedAt).map((g) => g.id);
      const wanted = [...new Set(outfits.flatMap((o) => (joined.includes(o.userId) ? o.garmentIds : [])))];
      const worn = wanted.length ? await db().select().from(garment).where(and(inArray(garment.id, wanted), eq(garment.wished, false))) : [];
      const room = (g: GarmentRow): RoomPiece => ({
        id: g.id,
        name: g.name,
        category: g.category,
        type: g.type,
        colour: g.colour,
        swatches: g.swatches,
        imageUrl: g.cutoutId && `/events/${id}/photos/${g.cutoutId}/thumb`,
      });
      return {
        id,
        name: row.event.name,
        isMine: row.event.userId === userId,
        me: userId,
        guests: guests
          .map((g) => ({ id: g.id, name: firstName(g.name), joined: Boolean(g.joinedAt), isFriend: friends.some((f) => f.id === g.id) }))
          .sort((x, y) => Number(y.id === userId) - Number(x.id === userId) || Number(y.joined) - Number(x.joined) || x.name.localeCompare(y.name)),
        parts: parts.map((part) => ({
          id: part.id,
          name: part.name,
          day: part.day,
          occasion: part.occasion,
          outfits: outfits
            .filter((o) => o.partId === part.id && joined.includes(o.userId))
            // Both have to match: an id alone doesn't make it that person's to show.
            .map((o) => ({ userId: o.userId, pieces: worn.filter((g) => g.userId === o.userId && o.garmentIds.includes(g.id)).map(room) }))
            .filter((o) => o.pieces.length),
        })),
      };
    },

    /** What this person will wear to one part, or nothing yet. Their own clothes, in a room they've joined. */
    async setEventOutfit(partId: string, garmentIds: string[]) {
      const [part] = await db()
        .select({ id: eventPart.id })
        .from(eventPart)
        .innerJoin(eventGuest, and(eq(eventGuest.eventId, eventPart.eventId), eq(eventGuest.userId, userId), not(isNull(eventGuest.joinedAt))))
        .where(eq(eventPart.id, partId));
      if (!part) return false;
      if (!garmentIds.length) {
        await db().delete(eventOutfit).where(and(eq(eventOutfit.partId, partId), eq(eventOutfit.userId, userId)));
        return true;
      }
      const own = await garmentsWhere(garmentIds);
      if (own.length !== garmentIds.length || own.some((g) => g.wished)) return false;
      await db()
        .insert(eventOutfit)
        .values({ partId, userId, garmentIds })
        .onConflictDoUpdate({ target: [eventOutfit.partId, eventOutfit.userId], set: { garmentIds } });
      return true;
    },

    /** A cut-out someone is wearing to this event, for those who joined. */
    async eventPhoto(id: string, cutoutId: string, size: PhotoSize) {
      const [found] = await db()
        .select({ ownerId: garment.userId })
        .from(garment)
        .innerJoin(eventOutfit, and(eq(eventOutfit.userId, garment.userId), sql`${garment.id} = any(${eventOutfit.garmentIds})`))
        .innerJoin(eventPart, and(eq(eventPart.id, eventOutfit.partId), eq(eventPart.eventId, id)))
        .innerJoin(eventGuest, and(eq(eventGuest.eventId, id), eq(eventGuest.userId, userId), not(isNull(eventGuest.joinedAt))))
        // A borrowed piece that has gone back is a wish again, and no longer theirs to show.
        .where(and(eq(garment.cutoutId, cutoutId), eq(garment.wished, false)))
        .limit(1);
      return found ? readPhoto(found.ownerId, cutoutId, size) : null;
    },

    // ---- Looks together. Everyone in one has to agree, and anyone in one can end it. ----

    /** Asks up to two people this person shares closets with. Null when it can't: a stranger, too many, or too many open. */
    async startTogether(occasion: string, friendIds: string[]) {
      const known = (await this.friends()).map((f) => f.id);
      const others = [...new Set(friendIds)];
      if (!others.length || others.length > MOST_TOGETHER - 1 || !others.every((id) => known.includes(id))) return null;
      const [open] = await db().select({ n: count() }).from(together).where(eq(together.userId, userId));
      if (open.n >= MAX_TOGETHERS) return null;
      return db().transaction(async (tx) => {
        const [row] = await tx.insert(together).values({ userId, occasion }).returning();
        await tx.insert(togetherMember).values([userId, ...others].map((id) => ({ togetherId: row.id, userId: id })));
        return row.id;
      });
    },

    /** The ones this person is in, newest first. */
    async togethers(id?: string): Promise<Together[]> {
      const rows = await db()
        .select({ look: together, me: togetherMember })
        .from(together)
        .innerJoin(togetherMember, and(eq(togetherMember.togetherId, together.id), eq(togetherMember.userId, userId)))
        .where(id ? eq(together.id, id) : undefined)
        .orderBy(desc(together.createdAt));
      if (!rows.length) return [];
      const members = await db()
        .select({ togetherId: togetherMember.togetherId, id: user.id, name: user.name, readyAt: togetherMember.readyAt })
        .from(togetherMember)
        .innerJoin(user, eq(user.id, togetherMember.userId))
        .where(inArray(togetherMember.togetherId, rows.map((r) => r.look.id)));
      return rows.map(({ look, me }) => {
        const all = members.filter((m) => m.togetherId === look.id);
        const everyone = all.length > 1 && all.every((m) => m.readyAt);
        const working = Boolean(look.status) && !["done", "failed"].includes(look.status!);
        const stale = working && Date.now() - look.startedAt.getTime() > STALE_MS;
        const state = working && !stale ? "working" : look.photoId ? "done" : look.status ? "failed" : everyone ? "ready" : "gathering";
        return {
          id: look.id,
          occasion: look.occasion,
          state,
          isMine: look.userId === userId,
          starter: firstName(all.find((m) => m.id === look.userId)?.name ?? ""),
          canMake: look.userId === userId && everyone && state !== "working" && look.attempts < MAX_ATTEMPTS_TOGETHER,
          startedAt: look.startedAt,
          // The photo's id is part of the address, so a new picture isn't mistaken for the old one.
          imageUrl: look.photoId && `/together/${look.id}/picture?v=${look.photoId}`,
          members: all
            .map((m) => ({ id: m.id, name: firstName(m.name), isMe: m.id === userId, ready: Boolean(m.readyAt) }))
            .sort((x, y) => Number(y.isMe) - Number(x.isMe) || x.name.localeCompare(y.name)),
          mine: me.garmentIds,
        };
      });
    },

    /** Picks what to wear and agrees to be in the picture. Only ever for yourself, and only with your own clothes. */
    async joinTogether(id: string, garmentIds: string[]) {
      const own = garmentIds.length ? await garmentsWhere(garmentIds) : [];
      if (!own.length || own.length !== garmentIds.length || own.some(isNotLent)) return false;
      const [row] = await db()
        .update(togetherMember)
        .set({ garmentIds, readyAt: new Date() })
        .where(and(eq(togetherMember.togetherId, id), eq(togetherMember.userId, userId)))
        .returning();
      return Boolean(row);
    },

    /** Takes this person out. The picture goes too, since they are in it. */
    async leaveTogether(id: string) {
      const [mineIn] = await db()
        .select({ look: together })
        .from(together)
        .innerJoin(togetherMember, and(eq(togetherMember.togetherId, together.id), eq(togetherMember.userId, userId)))
        .where(eq(together.id, id));
      if (mineIn) await deleteTogethers([mineIn.look]);
    },

    /** Everyone's photo and chosen clothes, once all have agreed. Null when it's not this person's to start, or not time yet. */
    async startTogetherPicture(id: string) {
      const [look] = await this.togethers(id);
      if (!look?.canMake) return null;
      const [started] = await db()
        .update(together)
        .set({ status: "running", startedAt: new Date(), attempts: sql`${together.attempts} + 1` })
        .where(
          and(
            eq(together.id, id),
            eq(together.userId, userId),
            lt(together.attempts, MAX_ATTEMPTS_TOGETHER),
            or(
              isNull(together.status),
              inArray(together.status, ["done", "failed"]),
              lt(together.startedAt, new Date(Date.now() - STALE_MS)),
            ),
          ),
        )
        .returning();
      if (!started) return null;
      const members = await db().select().from(togetherMember).where(eq(togetherMember.togetherId, id));
      return Promise.all(
        members.map(async (member) => {
          const [[body], [tape], pieces] = await Promise.all([
            db().select().from(bodyPhoto).where(eq(bodyPhoto.userId, member.userId)),
            db().select({ height: measurements.height }).from(measurements).where(eq(measurements.userId, member.userId)),
            member.garmentIds.length
              ? db()
                  .select()
                  .from(garment)
                  .where(and(eq(garment.userId, member.userId), inArray(garment.id, member.garmentIds)))
              : [],
          ]);
          const person = body && (await readPhoto(member.userId, body.photoId, "full"));
          if (!member.readyAt || !person || !pieces.length) throw new Error("Someone's photo or clothes are gone");
          const garments = await Promise.all(
            pieces.map(async (g) => {
              const image = await readPhoto(member.userId, g.photoId, "full");
              if (!image) throw new Error("A piece is gone");
              return { image, name: g.name, category: g.category, type: g.type, wornBy: g.wornBy };
            }),
          );
          return { person, garments, height: tape?.height ?? null };
        }),
      );
    },

    async finishTogether(id: string, picture: Buffer) {
      const photoId = await saveCutout(userId, picture);
      const [before] = await db().select().from(together).where(and(eq(together.id, id), eq(together.userId, userId)));
      const [row] = await db()
        .update(together)
        .set({ status: "done", photoId })
        .where(and(eq(together.id, id), eq(together.userId, userId)))
        .returning();
      // Someone left while it was being made, which ends it for everyone.
      const unwanted = row ? before?.photoId : photoId;
      if (unwanted) await deletePhoto(userId, unwanted);
    },

    async failTogether(id: string) {
      await db()
        .update(together)
        .set({ status: "failed" })
        .where(and(eq(together.id, id), eq(together.userId, userId)));
    },

    /** Undoes the start when the budget is used up, so it doesn't count as a try. */
    async cancelTogether(id: string) {
      await db()
        .update(together)
        .set({
          status: sql`case when ${together.photoId} is null then null else 'done'::render_status end`,
          attempts: sql`${together.attempts} - 1`,
        })
        .where(and(eq(together.id, id), eq(together.userId, userId)));
    },

    /** For the people in it and nobody else. */
    async togetherPicture(id: string) {
      const [row] = await db()
        .select({ ownerId: together.userId, photoId: together.photoId })
        .from(together)
        .innerJoin(togetherMember, and(eq(togetherMember.togetherId, together.id), eq(togetherMember.userId, userId)))
        .where(eq(together.id, id));
      return row?.photoId ? readPhoto(row.ownerId, row.photoId, "cutout") : null;
    },

    async pictures(): Promise<Pictures> {
      const [row] = await db().select().from(pictureUse).where(eq(pictureUse.userId, userId));
      return { used: row?.n ?? 0, bought: row?.bought ?? 0, boughtUsed: row?.boughtUsed ?? 0 };
    },

    /**
     * Counts AI pictures against the shared budget and this person's share, or says which is used up. When either is,
     * pictures they bought are used instead. Those are paid for, so no limit of ours applies to them.
     * `onUs` leaves their share alone, for making something again that we got wrong.
     * The lock makes simultaneous requests take turns, so no limit can be overshot.
     */
    async claimPicture(limits: { perDay: number; ever: number; perPerson: number | null }, n = 1, onUs = false) {
      return db().transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('flamingle render tally'))`);
        const today = new Date().toISOString().slice(0, 10);
        const rows = await tx.select().from(renderTally);
        const [mineSoFar] = await tx.select().from(pictureUse).where(eq(pictureUse.userId, userId));
        const room = {
          ever: limits.ever - rows.reduce((sum, row) => sum + row.n, 0),
          person: onUs || limits.perPerson === null ? Infinity : limits.perPerson - (mineSoFar?.n ?? 0),
          today: limits.perDay - (rows.find((row) => row.day === today)?.n ?? 0),
        };
        const free = Math.min(n, Math.max(0, Math.floor(Math.min(room.ever, room.person, room.today))));
        const bought = n - free;
        if (bought && (onUs || !mineSoFar || mineSoFar.bought - mineSoFar.boughtUsed < bought))
          return room.ever < n ? ("ever" as const) : room.person < n ? ("person" as const) : ("today" as const);
        await tx
          .insert(renderTally)
          .values({ day: today, n: free, bought })
          .onConflictDoUpdate({
            target: renderTally.day,
            set: { n: sql`${renderTally.n} + ${free}`, bought: sql`${renderTally.bought} + ${bought}` },
          });
        if (onUs) return null;
        await tx
          .insert(pictureUse)
          .values({ userId, n: free })
          .onConflictDoUpdate({
            target: pictureUse.userId,
            set: { n: sql`${pictureUse.n} + ${free}`, boughtUsed: sql`${pictureUse.boughtUsed} + ${bought}` },
          });
        return null;
      });
    },

    /** Whether the app can still make pictures for someone new, or how long it can't. Says nothing about their own share. */
    async budgetGone({ perDay, ever }: { perDay: number; ever: number }) {
      const rows = await db().select().from(renderTally);
      if (rows.reduce((sum, row) => sum + row.n, 0) >= ever) return "ever" as const;
      const today = new Date().toISOString().slice(0, 10);
      return (rows.find((row) => row.day === today)?.n ?? 0) >= perDay ? ("today" as const) : null;
    },

    /** Gives pictures back when they didn't work. The shared count keeps them, since we may still have paid. */
    async refundPicture(n = 1) {
      await db()
        .update(pictureUse)
        .set(givenBack(n))
        .where(eq(pictureUse.userId, userId));
    },

    async photo(photoId: string, size: "full" | "cutout" = "full") {
      const photo = await readPhoto(userId, photoId, size);
      if (!photo) throw new Error("Photo is missing");
      return photo;
    },

    /** Removes the account and everything in it. The database clears every table that points at the user. */
    async deleteEverything() {
      // Pictures with others in them are kept in someone else's folder, so they need finding first.
      await deleteTogethers(await sharedTogethers());
      await takeBack(eq(garment.lentBy, userId));
      await db().transaction(async (tx) => {
        // One account at a time: two friends leaving at once would each wait for the other's shared rows.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('delete account'))`);
        await tx.delete(user).where(eq(user.id, userId));
      });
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
    pieces: row.sample
      ? oursIn(row.sample).map(({ name, brand, category }) => ({ name, brand, category }))
      : pieces.sort((x, y) => HEAD_TO_TOE.indexOf(x.category) - HEAD_TO_TOE.indexOf(y.category)),
    picture: () => readPhoto(userId, photoId, isCutout ? "cutout" : "full"),
  };
}

/** A vote someone started, for anyone holding its link. Null once it's over, or too few of its looks are left. */
export async function openPoll(token: string) {
  const [row] = await db()
    .select()
    .from(poll)
    .where(and(eq(poll.token, token), gt(poll.createdAt, pollCutoff())));
  if (!row) return null;
  const looks = await db()
    .select()
    .from(render)
    .where(and(eq(render.userId, row.userId), inArray(render.id, row.renderIds), eq(render.status, "done")));
  if (looks.length < 2) return null;
  const worn = await db()
    .select({ renderId: renderGarment.renderId, id: garment.id, name: garment.name, category: garment.category })
    .from(renderGarment)
    .innerJoin(garment, and(eq(garment.id, renderGarment.garmentId), eq(garment.userId, row.userId)))
    .where(inArray(renderGarment.renderId, looks.map((l) => l.id)));
  const piecesOf = (id: string) =>
    worn
      .filter((w) => w.renderId === id)
      .sort((x, y) => HEAD_TO_TOE.indexOf(x.category) - HEAD_TO_TOE.indexOf(y.category));
  const shared = piecesOf(looks[0].id).filter((p) => looks.every((l) => piecesOf(l.id).some((q) => q.id === p.id)));
  const sorted = looks.sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime());
  return {
    looks: sorted.map((look) => {
      if (look.sample) return { id: look.id, isCutout: look.isCutout, name: lookName(oursIn(look.sample)) };
      const own = piecesOf(look.id).filter((p) => !shared.some((s) => s.id === p.id));
      return { id: look.id, isCutout: look.isCutout, name: lookName(own.length ? own : piecesOf(look.id)) };
    }),
    picture: async (lookId: string) => {
      const look = looks.find((l) => l.id === lookId);
      if (!look?.photoId) return null;
      const picture = await readPhoto(row.userId, look.photoId, look.isCutout ? "cutout" : "full");
      return picture && { picture, isCutout: look.isCutout };
    },
    /** Their own choice, and the count once they have made one. */
    async standing(voter: string | null) {
      const votes = await db()
        .select({ renderId: pollVote.renderId, voter: pollVote.voter })
        .from(pollVote)
        .where(eq(pollVote.pollId, row.id));
      const mine = votes.find((v) => v.voter === voter)?.renderId ?? null;
      const counts = Object.fromEntries(looks.map((l) => [l.id, votes.filter((v) => v.renderId === l.id).length]));
      return { mine, counts: mine ? counts : null };
    },
    async vote(voter: string, lookId: string, name: string | null) {
      if (!looks.some((l) => l.id === lookId)) return false;
      const [{ n }] = await db().select({ n: count() }).from(pollVote).where(eq(pollVote.pollId, row.id));
      const [before] = await db()
        .select({ voter: pollVote.voter })
        .from(pollVote)
        .where(and(eq(pollVote.pollId, row.id), eq(pollVote.voter, voter)));
      if (!before && n >= MOST_VOTES) return false;
      await db()
        .insert(pollVote)
        .values({ pollId: row.id, voter, renderId: lookId, name })
        .onConflictDoUpdate({ target: [pollVote.pollId, pollVote.voter], set: { renderId: lookId, name } });
      return true;
    },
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

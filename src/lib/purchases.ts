import "server-only";
import { and, count, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db } from "./db/index.ts";
import { pictureUse, purchase } from "./db/schema.ts";
import { env } from "./env.ts";
import { report } from "./monitor.ts";
import type { Pack } from "./packs.ts";
import { openPaymentPage, paymentFor } from "./razorpay.ts";

const HOUR_MS = 60 * 60 * 1000;
/** Opening the payment page is free, but not something anyone does over and over. */
const PAGES_PER_HOUR = 10;
/** After this, a payment page that was never paid isn't worth asking about. */
const WORTH_ASKING_MS = 48 * HOUR_MS;

/** Where to pay for a pack, or null when they've opened too many of these pages. */
export async function startPurchase(userId: string, pack: Pack) {
  const [recent] = await db()
    .select({ n: count() })
    .from(purchase)
    .where(and(eq(purchase.userId, userId), gte(purchase.createdAt, new Date(Date.now() - HOUR_MS))));
  if (recent.n >= PAGES_PER_HOUR) return null;
  const paise = pack.rupees * 100;
  const [{ id }] = await db()
    .insert(purchase)
    .values({ userId, pack: pack.id, pictures: pack.pictures, paise, isTest: env.razorpayIsTest })
    .returning();
  try {
    const { linkId, url } = await openPaymentPage({ id, paise, description: `Flamingle ${pack.name}: ${pack.pictures} pictures` });
    await db().update(purchase).set({ linkId }).where(eq(purchase.id, id));
    return url;
  } catch (error) {
    await db().delete(purchase).where(eq(purchase.id, id));
    throw error;
  }
}

/**
 * Asks Razorpay whether this was paid, and hands over the pictures if so. Safe to call any number of times, from
 * anywhere: they're only ever handed over once.
 */
export async function settle(id: string) {
  const [row] = await db().select().from(purchase).where(eq(purchase.id, id));
  if (!row?.linkId) return null;
  if (row.status !== "open") return row.status;
  const paymentId = await paymentFor({ id, linkId: row.linkId, paise: row.paise });
  if (!paymentId) return "open" as const;
  const buyer = await db().transaction(async (tx) => {
    const [paid] = await tx
      .update(purchase)
      .set({ status: "paid", paymentId, paidAt: new Date() })
      .where(and(eq(purchase.id, id), eq(purchase.status, "open")))
      .returning();
    if (!paid) return "handled already" as const;
    if (!paid.userId) return null;
    await tx
      .insert(pictureUse)
      .values({ userId: paid.userId, n: 0, bought: paid.pictures })
      .onConflictDoUpdate({ target: pictureUse.userId, set: { bought: sql`${pictureUse.bought} + ${paid.pictures}` } });
    return paid.userId;
  });
  if (!buyer) await report("Packs", new Error(`Payment ${paymentId} came in after the account was deleted. Refund it.`));
  return "paid" as const;
}

/** Settles whatever this person may have paid for without us hearing of it. */
export async function settleRecent(userId: string) {
  const open = await db()
    .select({ id: purchase.id })
    .from(purchase)
    .where(
      and(
        eq(purchase.userId, userId),
        eq(purchase.status, "open"),
        isNotNull(purchase.linkId),
        gte(purchase.createdAt, new Date(Date.now() - WORTH_ASKING_MS)),
      ),
    )
    .orderBy(desc(purchase.createdAt))
    .limit(3);
  await Promise.all(open.map(({ id }) => settle(id).catch((error) => report("Packs", error, userId))));
}

/** How far along one of their own purchases is. */
export async function purchaseState(userId: string, id: string) {
  const [row] = await db().select().from(purchase).where(and(eq(purchase.id, id), eq(purchase.userId, userId)));
  return row?.status ?? null;
}

/** Takes back the pictures of a payment that was refunded in full. Any already used stay used. */
export async function refunded(paymentId: string, paise: number) {
  await db().transaction(async (tx) => {
    const [row] = await tx
      .update(purchase)
      .set({ status: "refunded", refundedAt: new Date() })
      .where(and(eq(purchase.paymentId, paymentId), eq(purchase.status, "paid"), eq(purchase.paise, paise)))
      .returning();
    if (!row?.userId) return;
    await tx
      .update(pictureUse)
      .set({ bought: sql`greatest(${pictureUse.bought} - ${row.pictures}, ${pictureUse.boughtUsed})` })
      .where(eq(pictureUse.userId, row.userId));
  });
}

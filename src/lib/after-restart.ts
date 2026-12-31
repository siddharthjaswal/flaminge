import "server-only";
import { and, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { db } from "./db/index.ts";
import { bodyPhoto, garment, lookView, pictureUse, render, together } from "./db/schema.ts";
import { givenBack } from "./picture-use.ts";

const SORRY = "We restarted in the middle of this one. Try again. It hasn't used up a picture.";

/**
 * AI work runs inside the app, so a restart cuts it off and nothing would ever finish it. Run once as the app
 * starts: what was under way before `started` is marked as failed at once instead of keeping someone waiting, the
 * try doesn't count, and the picture goes back to whoever asked. Cut-outs are offered again on their own.
 */
export async function tidyAfterRestart(started: Date) {
  const cut = ["queued", "running"] as const;
  return db().transaction(async (tx) => {
    const looks = await tx
      .update(render)
      .set({ status: "failed", error: SORRY, attempts: sql`greatest(${render.attempts} - 1, 0)` })
      .where(and(inArray(render.status, cut), lt(render.startedAt, started), ne(render.provider, "sample")))
      .returning({ userId: render.userId });
    const views = await tx
      .update(lookView)
      .set({ status: "failed", attempts: sql`greatest(${lookView.attempts} - 1, 0)` })
      .where(and(inArray(lookView.status, cut), lt(lookView.startedAt, started)))
      .returning({ userId: lookView.userId });
    const groups = await tx
      .update(together)
      .set({ status: "failed", attempts: sql`greatest(${together.attempts} - 1, 0)` })
      .where(and(inArray(together.status, cut), lt(together.startedAt, started)))
      .returning({ userId: together.userId });
    const people = await tx
      .update(bodyPhoto)
      .set({ cutoutStatus: "failed", cutoutAttempts: sql`greatest(${bodyPhoto.cutoutAttempts} - 1, 0)` })
      .where(and(inArray(bodyPhoto.cutoutStatus, cut), lt(bodyPhoto.cutoutStartedAt, started)))
      .returning({ userId: bodyPhoto.userId });
    // Not for clothes: up to four of those share one picture, so that could hand out more than was spent.
    for (const { userId } of [...looks, ...views, ...groups, ...people])
      await tx.update(pictureUse).set(givenBack(1)).where(eq(pictureUse.userId, userId));

    const clothes = await tx
      .update(garment)
      .set({ cutoutStatus: "failed", cutoutAttempts: sql`greatest(${garment.cutoutAttempts} - 1, 0)` })
      .where(and(inArray(garment.cutoutStatus, cut), lt(garment.cutoutStartedAt, started)))
      .returning({ userId: garment.userId });
    return { looks: looks.length, views: views.length, groups: groups.length, people: people.length, clothes: clothes.length };
  });
}

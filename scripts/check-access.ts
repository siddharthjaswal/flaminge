// Proves that people can't read or change each other's things. Needs `pnpm db:start`.
// Run: pnpm test:access
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { claimPaidRender, claimRead, closetOf } from "../src/lib/closet.ts";
import { db } from "../src/lib/db/index.ts";
import { garment, render, renderGarment, renderTally, user } from "../src/lib/db/schema.ts";
import { env } from "../src/lib/env.ts";
import { readPhoto } from "../src/lib/photos.ts";

assert.match(env.databaseUrl, /@(127\.0\.0\.1|localhost)[:/]/, "Only run this against the local database");

async function person() {
  const [row] = await db()
    .insert(user)
    .values({ name: "Access check", email: `${randomUUID()}@check.invalid` })
    .returning();
  return { id: row.id, closet: closetOf(row.id) };
}

const jpeg = await sharp({ create: { width: 800, height: 1000, channels: 3, background: "#3f7f80" } })
  .jpeg()
  .toBuffer();
const webp = await sharp({ create: { width: 300, height: 400, channels: 4, background: "#3f7f8080" } })
  .webp()
  .toBuffer();
const [a, b] = await Promise.all([person(), person()]);
const tally = await db().select().from(renderTally);
const folder = (id: string) => join(env.photoDir, id);

try {
  const tee = await a.closet.addGarment({ name: "A's tee", category: "top" }, jpeg);
  await a.closet.setBodyPhoto(jpeg);
  const { bodyPhotoId, garments } = await a.closet.outfit([tee]);
  assert.ok(bodyPhotoId);
  const photoId = garments[0].photoId;

  // A sees their own things.
  assert.equal((await a.closet.garments()).length, 1);
  assert.ok(await readPhoto(a.id, photoId, "full"));
  const thumb = await readPhoto(a.id, photoId, "thumb");
  assert.ok(thumb && thumb.length < jpeg.length, "Thumbnails should be smaller");

  // B sees nothing of A's, even knowing every id.
  assert.deepEqual(await b.closet.garments(), []);
  assert.equal(await b.closet.body(), null);
  assert.equal(await b.closet.garment(tee), null);
  assert.deepEqual(await b.closet.outfit([tee]), { bodyPhotoId: null, garments: [] });
  for (const id of [photoId, bodyPhotoId]) {
    assert.equal(await readPhoto(b.id, id, "full"), null, "B can read A's photo");
    assert.equal(await readPhoto(b.id, id, "thumb"), null, "B can read A's thumbnail");
    await assert.rejects(b.closet.photo(id));
  }

  // Cut-outs: B can't start, finish, fail, drop or edit A's.
  const target = { garmentId: tee };
  const details = { name: "Mine now", category: "top", colour: null, brand: null, size: null, sourceUrl: null } as const;
  assert.equal(await b.closet.startCutout(target), null, "B started A's cut-out");
  assert.equal(await a.closet.startCutout(target), photoId);
  assert.equal(await a.closet.startCutout(target), null, "A cut-out was started twice");
  await b.closet.finishCutout(target, photoId, webp);
  await b.closet.failCutout(target, photoId);
  assert.equal(existsSync(folder(b.id)), false, "A refused cut-out left files behind");
  assert.equal((await a.closet.garments())[0].cutout, "working", "B changed A's cut-out");
  await a.closet.finishCutout(target, photoId, webp);
  const cut = (await a.closet.garment(tee))!;
  assert.equal(cut.isCutout, true);
  const cutoutId = cut.imageUrl.split("/")[2];
  assert.ok(await readPhoto(a.id, cutoutId, "cutout"));
  assert.equal(await readPhoto(b.id, cutoutId, "cutout"), null, "B can read A's cut-out");
  await b.closet.dropCutout(tee);
  await b.closet.updateGarment(tee, details);
  assert.equal((await a.closet.garment(tee))!.isCutout, true, "B dropped A's cut-out");
  assert.equal((await a.closet.garments())[0].name, "A's tee", "B renamed A's garment");

  // A second try replaces the first, a cancelled one costs nothing, and three is the limit.
  assert.ok(await a.closet.startCutout(target));
  await a.closet.finishCutout(target, photoId, webp);
  assert.equal(await readPhoto(a.id, cutoutId, "cutout"), null, "The old cut-out was left behind");
  for (let i = 0; i < 4; i++) {
    assert.ok(await a.closet.startCutout(target));
    await a.closet.cancelCutout(target, photoId);
  }
  assert.equal((await a.closet.garments())[0].cutout, "done", "Cancelling lost the cut-out");
  assert.ok(await a.closet.startCutout(target));
  await a.closet.failCutout(target, photoId);
  assert.equal(await a.closet.startCutout(target), null, "A fourth try was allowed");
  assert.equal((await a.closet.garments())[0].isCutout, true, "A failed try lost the old cut-out");
  await a.closet.dropCutout(tee);
  assert.equal((await a.closet.garments())[0].isCutout, false);

  // A cut-out of a photo that has been replaced meanwhile is thrown away.
  assert.equal(await a.closet.startCutout("body"), bodyPhotoId);
  await a.closet.setBodyPhoto(jpeg);
  await a.closet.finishCutout("body", bodyPhotoId, webp);
  assert.equal((await a.closet.body())!.isCutout, false, "An old cut-out was put on a new photo");
  assert.deepEqual(await a.closet.uncut(), ["body"]);

  // Tricks with paths go nowhere.
  for (const id of [`../${a.id}/${photoId}`, "..", "", `${photoId}/../x`, `${photoId}\0`, photoId.toUpperCase()]) {
    assert.equal(await readPhoto(b.id, id, "full"), null, `Path trick worked: ${id}`);
  }

  // B can't remove A's clothes or touch A's looks.
  await b.closet.removeGarment(tee);
  assert.equal((await a.closet.garments()).length, 1, "B removed A's garment");
  const look = await a.closet.startRender("same-look", "sample", [tee]);
  assert.ok(look);
  assert.deepEqual(await b.closet.looks(), []);
  assert.deepEqual(await b.closet.looks(look), []);
  assert.equal(await b.closet.findRender("same-look"), null);
  assert.equal(await b.closet.retryRender(look, 1), false);
  await b.closet.failRender(look, "sabotage");
  assert.equal((await a.closet.looks(look))[0].state, "working", "B changed A's look");

  // The same look can't be started twice, but B's identical one is separate.
  assert.equal(await a.closet.startRender("same-look", "sample", [tee]), null);

  // The database itself refuses a look that mixes owners, whatever the code says.
  await assert.rejects(b.closet.startRender("borrowed", "sample", [tee]));
  assert.deepEqual(await b.closet.looks(), [], "A refused look was half saved");
  await assert.rejects(db().insert(renderGarment).values({ userId: a.id, renderId: randomUUID(), garmentId: tee }));

  // Finishing works, and limits count per person.
  await a.closet.finishRender(look, jpeg);
  const [done] = await a.closet.looks(look);
  assert.equal(done.state, "done");
  assert.equal(done.garments[0].name, "A's tee");
  const today = new Date(Date.now() - 60_000);
  assert.equal(await a.closet.rendersSince(today), 1);
  assert.equal(await b.closet.rendersSince(today), 0);

  // Deleting everything leaves no rows and no files, and doesn't touch anyone else.
  await b.closet.addGarment({ name: "B's boots", category: "shoes" }, jpeg);
  const late = await a.closet.startRender("late", "sample", [tee]);
  assert.ok(late);
  await a.closet.deleteEverything();
  assert.equal(existsSync(folder(a.id)), false, "Files were left behind");
  await a.closet.finishRender(late, jpeg);
  await a.closet.finishCutout(target, photoId, webp);
  assert.equal(existsSync(folder(a.id)), false, "A late picture was left behind");
  assert.equal((await db().select().from(garment).where(eq(garment.userId, a.id))).length, 0);
  assert.equal((await db().select().from(render).where(eq(render.userId, a.id))).length, 0);
  assert.equal((await b.closet.garments()).length, 1);

  // The spending limits hold even when everyone taps at once, and across days.
  await db().delete(renderTally);
  const limits = { perDay: 5, ever: 8 };
  const claims = await Promise.all(Array.from({ length: 8 }, () => claimPaidRender(limits)));
  assert.equal(claims.filter((c) => c === null).length, 5, "The daily limit was overshot");
  assert.equal(claims.filter((c) => c === "today").length, 3);
  await db().insert(renderTally).values({ day: "2020-01-01", n: 3 });
  assert.equal(await claimPaidRender({ perDay: 100, ever: 8 }), "ever", "The overall limit was ignored");
  assert.equal(await claimPaidRender({ perDay: 100, ever: 9 }), null);

  assert.equal(await claimRead(1), true);
  assert.equal(await claimRead(1), false, "The reading limit was ignored");
  assert.equal(await claimPaidRender({ perDay: 100, ever: 10 }), null, "Reading photos used up the picture budget");

  console.log("Access rules and spending limits hold.");
} finally {
  await Promise.all([a, b].map((p) => p.closet.deleteEverything()));
  await db().delete(renderTally);
  if (tally.length) await db().insert(renderTally).values(tally);
  await db().$client.end();
}

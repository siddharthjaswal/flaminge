// Proves that people can't read or change each other's things. Needs `pnpm db:start`.
// Run: pnpm test:access
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { claimCheck, claimRead, closetOf, sharedLook } from "../src/lib/closet.ts";
import { db } from "../src/lib/db/index.ts";
import { friendInvite, garment, problem, render, renderGarment, renderTally, user } from "../src/lib/db/schema.ts";
import { env } from "../src/lib/env.ts";
import { noteVisit, overview, report } from "../src/lib/monitor.ts";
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
const wishPhotoOf = (wishes: { imageUrl: string }[]) => wishes[0].imageUrl.split("/")[2];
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
  const details = { name: "Mine now", category: "top", type: null, wornBy: null, colour: null, brand: null, size: null, sourceUrl: null } as const;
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

  // Wishes are kept apart from clothes, and only their owner can move them.
  const wish = await b.closet.addGarment({ name: "B's wish", category: "top", wished: true, price: "$20" }, jpeg);
  const e = await person();
  assert.equal((await b.closet.garments()).length, 1, "A wish hung in the closet");
  assert.equal((await b.closet.wishes())[0].price, "$20");
  assert.equal(await e.closet.gotWish(wish), false, "Someone else bought B's wish");
  assert.deepEqual(await e.closet.wishes(), []);
  await b.closet.saveSuggestions({ shopsFor: "men", items: [], basedOn: "" });
  assert.equal(await e.closet.suggestions(), null);

  // Outfit ideas belong to one person, and the saved ones survive a new question.
  const ask = { occasion: "work", weather: "mild", note: "" } as const;
  const [bootsB] = await b.closet.garments();
  const oneIdea = (name: string) => ({ name, why: "", garmentIds: [bootsB.id] });
  await b.closet.saveIdeas(ask, [oneIdea("first"), oneIdea("second")], { name: "Black belt", why: "" });
  const firstIdeas = await b.closet.ideas();
  assert.deepEqual(firstIdeas.ideas.map((i) => i.name), ["first", "second"]);
  assert.deepEqual(await e.closet.ideas(), { last: null, ideas: [] });
  const ideaId = firstIdeas.ideas[0].id;
  assert.equal(await b.closet.ideaCutouts(ideaId), null, "A sticker was made with a piece missing");
  await b.closet.startCutout({ garmentId: bootsB.id });
  await b.closet.finishCutout({ garmentId: bootsB.id }, (await b.closet.outfit([bootsB.id])).garments[0].photoId, webp);
  assert.equal((await b.closet.ideaCutouts(ideaId))!.length, 1);
  assert.equal(await e.closet.ideaCutouts(ideaId), null, "Someone else can make stickers of B's clothes");
  await e.closet.keepIdea(firstIdeas.ideas[0].id, true);
  assert.equal((await b.closet.ideas()).ideas[0].saved, false, "Someone else saved B's idea");
  await b.closet.keepIdea(firstIdeas.ideas[1].id, true);
  await b.closet.saveIdeas(ask, [oneIdea("third"), { name: "lost", why: "", garmentIds: [bootsB.id, wish] }], null);
  const nextIdeas = await b.closet.ideas();
  assert.deepEqual(nextIdeas.ideas.map((i) => i.name).sort(), ["second", "third"], "Wrong ideas were kept");
  assert.equal(nextIdeas.last!.missing, null);

  // Sharing a look: only its owner can start or stop, and the link shows that look and nothing else.
  const own = (await b.closet.startRender("share-me", "sample", [wish]))!;
  assert.equal(await b.closet.shareLook(own), null, "An unfinished look was shared");
  await b.closet.finishRender(own, webp, true);
  assert.equal(await e.closet.shareLook(own), null, "Someone else shared B's look");
  assert.equal(await e.closet.lookCutouts(own), null, "Someone else can make stickers of B");
  assert.ok((await b.closet.lookCutouts(own))!.person);
  const shareToken = (await b.closet.shareLook(own))!;
  assert.ok(shareToken.length >= 24, "The link is too easy to guess");
  assert.equal(await b.closet.shareLook(own), shareToken, "Sharing twice broke the first link");
  const seenLook = (await sharedLook(shareToken))!;
  assert.deepEqual(Object.keys(seenLook).sort(), ["isCutout", "picture", "pieces"], "The link gives away more than the look");
  assert.deepEqual(seenLook.pieces, [{ name: "B's wish", brand: null, category: "top" }]);
  assert.ok(await seenLook.picture());
  for (const guess of ["", own, "null", `${shareToken}x`]) assert.equal(await sharedLook(guess), null);
  await e.closet.stopSharingLook(own);
  assert.ok(await sharedLook(shareToken), "Someone else stopped B's sharing");
  await b.closet.stopSharingLook(own);
  assert.equal(await sharedLook(shareToken), null, "The link outlived the sharing");
  assert.notEqual(await b.closet.shareLook(own), shareToken, "An old link came back to life");

  // Extra views of a look: only its owner can ask for them, one set at a time, three tries, and none are left behind.
  const views = async () => (await b.closet.lookViews(own)).find((v) => v.kind === "turn")!;
  assert.equal(await e.closet.startViews(own, "turn"), null, "Someone else started views of B");
  assert.equal((await views()).state, "none");
  const starts = await Promise.all(Array.from({ length: 5 }, () => b.closet.startViews(own, "turn")));
  assert.equal(starts.filter(Boolean).length, 1, "A double tap paid twice");
  await b.closet.cancelViews(own, "turn");
  assert.equal((await views()).state, "none", "Running out of budget used up a try");
  assert.ok(await b.closet.startViews(own, "turn"));
  await e.closet.failViews(own, "turn");
  await e.closet.finishViews(own, "turn", [webp]);
  assert.equal((await views()).state, "working", "Someone else ended B's views");
  assert.equal(existsSync(folder(e.id)), false, "Views nobody can see were kept");
  await b.closet.finishViews(own, "turn", [webp, webp]);
  const firstSet = (await views()).pictures;
  assert.equal(firstSet.length, 2);
  assert.ok((await b.closet.lookCutouts(own, firstSet[1].id))!.person);
  assert.equal(await b.closet.lookCutouts(own, wishPhotoOf(await b.closet.wishes())), null, "Any photo passed as a view");
  assert.equal(await e.closet.lookCutouts(own, firstSet[1].id), null);
  assert.ok((await e.closet.lookViews(own)).every((v) => v.state === "none" && !v.pictures.length), "Someone else sees B's views");
  assert.ok(await b.closet.startViews(own, "turn"));
  await b.closet.cancelViews(own, "turn");
  assert.equal((await views()).state, "done", "Cancelling a second go lost the first set");
  assert.ok(await b.closet.startViews(own, "turn"));
  await b.closet.finishViews(own, "turn", [webp, webp]);
  assert.equal(await readPhoto(b.id, firstSet[0].id, "cutout"), null, "Replaced views were left behind");
  assert.ok(await b.closet.startViews(own, "turn"));
  await b.closet.failViews(own, "turn");
  assert.equal((await views()).pictures.length, 2, "A failed second go lost the first set");
  assert.equal(await b.closet.startViews(own, "turn"), null, "A fourth try was allowed");

  // Favourites and deleting: only their owner's, and deleting one while it's being made can't touch anything else.
  await e.closet.favouriteLook(own, true);
  assert.deepEqual(await b.closet.looks(undefined, true), [], "Someone else picked B's favourites");
  await b.closet.favouriteLook(own, true);
  assert.equal((await b.closet.looks(undefined, true)).length, 1);
  assert.equal(await e.closet.deleteLook(own), false, "Someone else deleted B's look");
  const doomed = (await b.closet.startRender("doomed", "sample", [wish]))!;
  assert.equal(await b.closet.deleteLook(doomed), false, "A look was deleted while it was being made");
  await b.closet.finishRender(doomed, webp, true);
  assert.ok(await b.closet.startViews(doomed, "turn"));
  await b.closet.finishViews(doomed, "turn", [webp]);
  const ofDoomed = (await b.closet.lookViews(doomed))[0].pictures[0].id;
  const [doomedLook] = await b.closet.looks(doomed);
  assert.equal(await b.closet.deleteLook(doomed), true);
  assert.deepEqual(await b.closet.looks(doomed), []);
  assert.equal(await readPhoto(b.id, ofDoomed, "cutout"), null, "A deleted look left its views behind");
  assert.equal(await readPhoto(b.id, doomedLook.imageUrl!.split("/")[2], "cutout"), null, "A deleted look left its picture behind");
  await b.closet.finishRender(doomed, webp, true);
  assert.ok(await readPhoto(b.id, wishPhotoOf(await b.closet.wishes()), "thumb"), "A late picture wiped B's other photos");
  assert.equal((await b.closet.looks()).length, 1);

  // The Stats page counts things, and never says what they are or shows them.
  await noteVisit(b.id);
  await report("Access check", new Error("Failed query: insert\nparams: B's secret"), b.id);
  const stats = await overview();
  const row = stats.people.find((p) => p.id === b.id)!;
  assert.deepEqual([row.pieces, row.looks, row.days], [1, 1, 1]);
  const everything = JSON.stringify(stats);
  for (const secret of ["B's boots", "B's wish", "B's secret", firstSet[0].id, "/photos/"]) {
    assert.ok(!everything.includes(secret), `The Stats page gives away ${secret}`);
  }
  for (let i = 1; i < stats.funnel.length; i++) assert.ok(stats.funnel[i].n <= stats.funnel[i - 1].n, "The funnel widens");
  await db().delete(problem).where(eq(problem.place, "Access check"));

  // Sharing: nothing before both agree.
  await b.closet.setBodyPhoto(jpeg);
  const { bodyPhotoId: bodyB, garments: ofB } = await b.closet.outfit([wish]);
  const wishPhoto = ofB[0].photoId;
  const token = (await b.closet.inviteFriend("partner"))!;
  assert.equal(await e.closet.readInvite("made-up"), null);
  assert.equal((await e.closet.readInvite(token))!.kind, "partner");
  assert.equal(await e.closet.friendCloset(b.id), null, "An unanswered invite opened the closet");
  assert.equal(await e.closet.friendPhoto(b.id, wishPhoto, "thumb"), null);
  assert.equal(await b.closet.acceptInvite(token), null, "Someone accepted their own invite");
  // Two people race for the same link: one gets in.
  const f = await person();
  const joined = await Promise.all([e.closet.acceptInvite(token), f.closet.acceptInvite(token)]);
  assert.equal(joined.filter(Boolean).length, 1, "One link let two people in");
  const [inn, out] = joined[0] ? [e, f] : [f, e];
  assert.equal(await out.closet.readInvite(token), null, "A used link still works");

  // Friends see clothes and wishes, both ways, and nothing else.
  const seen = (await inn.closet.friendCloset(b.id))!;
  assert.deepEqual([seen.garments.length, seen.wishes.length], [1, 1]);
  assert.ok(await b.closet.friendCloset(inn.id));
  assert.ok(await inn.closet.friendPhoto(b.id, wishPhoto, "thumb"));
  assert.equal(await inn.closet.friendPhoto(b.id, bodyB!, "full"), null, "A friend can see a photo of the person");
  const lookB = (await b.closet.startRender("b-look", "sample", [wish]))!;
  await b.closet.finishRender(lookB, jpeg);
  const lookPhoto = (await b.closet.looks(lookB))[0].imageUrl!.split("/")[2];
  assert.equal(await inn.closet.friendPhoto(b.id, lookPhoto, "full"), null, "A friend can see a look");
  assert.equal(await b.closet.startCutout({ garmentId: wish }), wishPhoto);
  await b.closet.finishCutout({ garmentId: wish }, wishPhoto, webp);
  assert.equal(await inn.closet.friendPhoto(b.id, wishPhoto, "thumb"), null, "A friend can see the photo behind a cut-out");
  const shown = (await inn.closet.friendCloset(b.id))!.wishes[0].imageUrl.split("/");
  assert.ok(await inn.closet.friendPhoto(b.id, shown[4], "thumb"));
  assert.deepEqual(await inn.closet.looks(), []);
  assert.equal(await inn.closet.garment(wish), null, "A friend can edit");
  assert.equal(await out.closet.friendCloset(b.id), null, "A stranger can see a shared closet");
  assert.equal(await out.closet.friendPhoto(b.id, wishPhoto, "thumb"), null);

  // Either side can end it, for both at once. A stranger can't.
  await out.closet.unfriend(b.id);
  assert.ok(await inn.closet.friendCloset(b.id));
  await inn.closet.unfriend(b.id);
  assert.equal(await inn.closet.friendCloset(b.id), null);
  assert.equal(await b.closet.friendCloset(inn.id), null, "Sharing went on one way");
  assert.equal(await inn.closet.friendPhoto(b.id, shown[4], "thumb"), null, "Pictures outlived the sharing");

  // Links run out, and there's a limit on how many are waiting.
  const late2 = (await b.closet.inviteFriend("friend"))!;
  await db().update(friendInvite).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(friendInvite.userId, b.id));
  assert.equal(await e.closet.readInvite(late2), null, "An old link still works");
  assert.equal(await e.closet.acceptInvite(late2), null);
  const many = [];
  for (let i = 0; i < 11; i++) many.push(await b.closet.inviteFriend("friend"));
  assert.equal(many.filter(Boolean).length, 10);
  await Promise.all([e, f].map((p) => p.closet.deleteEverything()));

  // The spending limits hold even when everyone taps at once, and across days.
  await db().delete(renderTally);
  const limits = { perDay: 5, ever: 8, perPerson: null };
  const claims = await Promise.all(Array.from({ length: 8 }, () => b.closet.claimPicture(limits)));
  assert.equal(claims.filter((c) => c === null).length, 5, "The daily limit was overshot");
  assert.equal(claims.filter((c) => c === "today").length, 3);
  await db().insert(renderTally).values({ day: "2020-01-01", n: 3 });
  assert.equal(await b.closet.claimPicture({ perDay: 100, ever: 8, perPerson: null }), "ever", "The overall limit was ignored");
  assert.equal(await b.closet.claimPicture({ perDay: 100, ever: 9, perPerson: null }), null);

  assert.equal(await claimCheck(1), true);
  assert.equal(await claimCheck(1), false, "The checking limit was ignored");
  assert.equal(await claimRead(1), true);
  assert.equal(await claimRead(1), false, "The reading limit was ignored");
  assert.equal(await b.closet.claimPicture({ perDay: 100, ever: 10, perPerson: null }), null, "Reading photos used up the picture budget");

  // One person's share runs out for them alone, even when they tap many times at once.
  await db().delete(renderTally);
  const c = await person();
  const share = { perDay: 100, ever: 100, perPerson: 4 };
  const taps = await Promise.all(Array.from({ length: 9 }, () => c.closet.claimPicture(share)));
  assert.equal(taps.filter((t) => t === null).length, 4, "One person got more than their share");
  assert.equal(taps.filter((t) => t === "person").length, 5);
  assert.equal(await c.closet.picturesUsed(), 4);
  await c.closet.refundPicture();
  assert.equal(await c.closet.claimPicture(share), null, "A refund didn't give a picture back");
  assert.equal(await c.closet.claimPicture(share), "person");
  const d = await person();
  await d.closet.refundPicture();
  assert.equal(await d.closet.picturesUsed(), 0, "A refund went below zero or to the wrong person");
  assert.equal(await d.closet.claimPicture(share), null, "Someone else's use counted against them");
  assert.equal((await db().select().from(renderTally))[0].n, 6, "The shared count is off");

  // Several at once count in full or not at all, and making our own mistakes good costs them nothing.
  await db().delete(renderTally);
  const g = await person();
  assert.equal(await g.closet.claimPicture({ ...share, perPerson: 3 }, 2), null);
  assert.equal(await g.closet.claimPicture({ ...share, perPerson: 3 }, 2), "person", "Two were let in with room for one");
  assert.equal(await g.closet.picturesUsed(), 2);
  assert.equal(await g.closet.claimPicture({ ...share, perPerson: 2 }, 1, true), null);
  assert.equal(await g.closet.picturesUsed(), 2, "They paid for our mistake");
  assert.equal((await db().select().from(renderTally))[0].n, 3, "Our mistake wasn't counted in the shared budget");
  assert.equal(await g.closet.claimPicture({ ...share, ever: 4 }, 2), "ever", "A pair overshot the overall limit");
  assert.equal(await g.closet.claimPicture({ ...share, ever: 3 }, 1, true), "ever", "Our own mistakes broke the hard stop");
  await Promise.all([c, d, g].map((p) => p.closet.deleteEverything()));

  console.log("Access rules and spending limits hold.");
} finally {
  await Promise.all([a, b].map((p) => p.closet.deleteEverything()));
  await db().delete(renderTally);
  if (tally.length) await db().insert(renderTally).values(tally);
  await db().$client.end();
}

// Proves that people can't read or change each other's things. Needs `pnpm db:start`.
// Run: pnpm test:access
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { tidyAfterRestart } from "../src/lib/after-restart.ts";
import { claimCheck, claimRead, closetOf, openPoll, sharedLook } from "../src/lib/closet.ts";
import { db } from "../src/lib/db/index.ts";
import { friendInvite, garment, pictureUse, problem, purchase, render, renderGarment, renderTally, user } from "../src/lib/db/schema.ts";
import { boughtLeft, canBuyPacks, env, picturesLeft } from "../src/lib/env.ts";
import { noteVisit, overview, report } from "../src/lib/monitor.ts";
import { PACKS } from "../src/lib/packs.ts";
import { readPhoto } from "../src/lib/photos.ts";
import { purchaseState, refunded, settle, settleRecent, startPurchase } from "../src/lib/purchases.ts";
import { isFromRazorpay } from "../src/lib/razorpay.ts";
import { finishJob, readJob, startJob } from "../src/lib/selfie-jobs.ts";

assert.match(env.databaseUrl, /@(127\.0\.0\.1|localhost)[:/]/, "Only run this against the local database");

async function person() {
  const [row] = await db()
    .insert(user)
    .values({ name: "Access check", email: `${randomUUID()}@check.invalid` })
    .returning();
  return { id: row.id, closet: closetOf(row.id) };
}

/** Packs, against a stand-in for Razorpay: paid for once, handed over once, and never without the money. */
async function checkPacks() {
  type Page = { reference_id: string; amount: number; currency: string; status: string; amount_paid: number; callback_url: string };
  const pages = new Map<string, Page>();
  let down = false;
  const server = createServer(async (request, response) => {
    const text = (await request.toArray()).join("");
    const id = request.url!.split("/")[3];
    if (request.method === "POST") {
      const name = `plink_${pages.size + 1}`;
      if (!down) pages.set(name, { ...JSON.parse(text), status: "created", amount_paid: 0 });
      response.statusCode = down ? 500 : 200;
      return response.end(JSON.stringify(down ? {} : { id: name, short_url: `https://pay.invalid/${name}`, status: "created" }));
    }
    const page = pages.get(id);
    response.statusCode = page && !down ? 200 : 500;
    response.end(JSON.stringify({ id, ...page, payments: page?.status === "paid" ? [{ payment_id: `pay_${id}` }] : null }));
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const settings = {
    RAZORPAY_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    RAZORPAY_KEY_ID: "rzp_live_check",
    RAZORPAY_KEY_SECRET: "key secret",
    RAZORPAY_WEBHOOK_SECRET: "webhook secret",
    PICTURES_PER_PERSON: "2",
    GEMINI_API_KEY: "check",
    CONTACT_EMAIL: "",
  };
  const before = Object.fromEntries(Object.keys(settings).map((name) => [name, process.env[name]]));
  Object.assign(process.env, settings);
  const ids: string[] = [];
  try {
    assert.equal(canBuyPacks(true), false, "Packs were on sale with nowhere to write to about them");
    process.env.CONTACT_EMAIL = "hello@check.invalid";
    assert.equal(canBuyPacks(false), true);
    process.env.RAZORPAY_KEY_ID = "rzp_test_check";
    assert.equal(canBuyPacks(false), false, "Anyone could get pictures with a pretend payment");
    assert.equal(canBuyPacks(true), true);
    process.env.RAZORPAY_KEY_ID = "rzp_live_check";

    await db().delete(renderTally);
    const [buyer, stranger] = await Promise.all([person(), person()]);
    const [pack] = PACKS;
    const limits = { perDay: 100, ever: 100, perPerson: 2 };
    const newest = async (userId: string) => (await db().select().from(purchase).where(eq(purchase.userId, userId))).find((row) => !ids.includes(row.id))!;
    const buy = async (who: typeof buyer) => {
      const url = await startPurchase(who.id, pack);
      const row = await newest(who.id);
      ids.push(row.id);
      return { url, id: row.id, page: pages.get(row.linkId!)!, paymentId: `pay_${row.linkId}` };
    };
    const pay = (page: Page) => Object.assign(page, { status: "paid", amount_paid: page.amount });

    const first = await buy(buyer);
    assert.match(first.url!, /^https:\/\/pay\.invalid\//);
    assert.equal(first.page.amount, pack.rupees * 100);
    assert.equal(first.page.currency, "INR");
    assert.ok(!JSON.stringify(first.page).includes("check.invalid"), "Razorpay was told who is paying");
    assert.equal(await settle(first.id), "open", "Pictures were handed over before paying");
    Object.assign(first.page, { status: "paid", amount_paid: 100 });
    assert.equal(await settle(first.id), "open", "Paying one rupee was enough");
    pay(first.page).reference_id = randomUUID();
    assert.equal(await settle(first.id), "open", "Someone else's payment counted");
    first.page.reference_id = first.id;
    down = true;
    await assert.rejects(settle(first.id));
    await settleRecent(buyer.id);
    down = false;
    assert.equal(boughtLeft(await buyer.closet.pictures()), 0);
    // The person coming back, Razorpay's message and its repeats can all arrive at the same moment.
    await Promise.all(Array.from({ length: 6 }, () => settle(first.id)));
    assert.equal(boughtLeft(await buyer.closet.pictures()), pack.pictures, "One payment was handed over more than once, or not at all");
    assert.equal(await purchaseState(buyer.id, first.id), "paid");
    assert.equal(await purchaseState(stranger.id, first.id), null, "Someone else could read a purchase");
    assert.equal(picturesLeft(await buyer.closet.pictures()), pack.pictures + 2);

    // Free ones go first, then bought ones, which none of our own limits touch.
    assert.equal(await buyer.closet.claimPicture(limits), null);
    assert.equal(await buyer.closet.claimPicture(limits, 2), null, "One free and one bought didn't add up to two");
    assert.deepEqual(await buyer.closet.pictures(), { used: 2, bought: pack.pictures, boughtUsed: 1 });
    assert.equal(await buyer.closet.claimPicture({ perDay: 0, ever: 0, perPerson: 2 }), null, "A bought picture was refused");
    assert.equal(await buyer.closet.claimPicture({ perDay: 0, ever: 0, perPerson: null }, 1, true), "ever", "Our own pictures used up bought ones");
    assert.equal(await stranger.closet.claimPicture({ perDay: 0, ever: 0, perPerson: 2 }), "ever");
    const [counted] = await db().select().from(renderTally);
    assert.deepEqual([counted.n, counted.bought], [2, 2], "Bought pictures ate into the free budget");
    await buyer.closet.refundPicture(3);
    assert.deepEqual(await buyer.closet.pictures(), { used: 1, bought: pack.pictures, boughtUsed: 0 });
    const taps = await Promise.all(Array.from({ length: pack.pictures + 6 }, () => buyer.closet.claimPicture(limits)));
    assert.equal(taps.filter((tap) => tap === null).length, pack.pictures + 1, "They got more than they paid for");
    assert.equal(picturesLeft(await buyer.closet.pictures()), 0);

    // Someone who pays and never comes back still gets theirs the next time they look.
    const second = await buy(buyer);
    pay(second.page);
    await settleRecent(buyer.id);
    assert.equal(boughtLeft(await buyer.closet.pictures()), pack.pictures);
    await buyer.closet.claimPicture(limits, 2);

    // Refunds: only in full, once, and never below nothing.
    await refunded(second.paymentId, 100);
    assert.equal(boughtLeft(await buyer.closet.pictures()), pack.pictures - 2, "A part refund took everything back");
    await Promise.all([refunded(second.paymentId, pack.rupees * 100), refunded(second.paymentId, pack.rupees * 100)]);
    assert.equal(boughtLeft(await buyer.closet.pictures()), 0);
    assert.equal(await settle(second.id), "refunded", "A refunded pack could be claimed again");
    assert.equal(boughtLeft(await buyer.closet.pictures()), 0);

    // A page that wouldn't open leaves nothing behind, and nobody can open them endlessly.
    down = true;
    await assert.rejects(startPurchase(stranger.id, pack));
    down = false;
    assert.equal(await newest(stranger.id), undefined);
    for (let i = 0; i < 10; i++) await buy(stranger);
    assert.equal(await startPurchase(stranger.id, pack), null, "Someone could open payment pages endlessly");

    // Deleting an account keeps the record of the payment, without the person.
    await Promise.all([buyer, stranger].map((x) => x.closet.deleteEverything()));
    const [kept] = await db().select().from(purchase).where(eq(purchase.id, first.id));
    assert.equal(kept.userId, null);
    assert.equal(kept.status, "paid");

    const text = '{"event":"payment_link.paid"}';
    const signed = createHmac("sha256", "webhook secret").update(text).digest("hex");
    assert.ok(isFromRazorpay(text, signed));
    for (const wrong of [null, "", "00", signed.replace(/^./, (c) => (c === "0" ? "1" : "0"))]) assert.ok(!isFromRazorpay(text, wrong));
    assert.ok(!isFromRazorpay(`${text} `, signed), "A changed message was believed");
  } finally {
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    for (const id of ids) await db().delete(purchase).where(eq(purchase.id, id));
    server.close();
  }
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
  await a.closet.setBodyPhoto(jpeg, false);
  const { bodyPhotoId, garments } = await a.closet.outfit([tee]);
  assert.ok(bodyPhotoId);
  const photoId = garments[0].photoId;

  // OpenAI only gets photos of someone who said yes, and a new photo needs a new yes.
  const openaiAllowed = async (who: typeof a) => (await who.closet.outfit([])).openaiAllowed;
  assert.equal(await openaiAllowed(a), false, "OpenAI was allowed without asking");
  await b.closet.allowOpenai(true);
  assert.equal(await openaiAllowed(a), false, "Someone else said yes for them");
  await a.closet.allowOpenai(true);
  assert.equal(await openaiAllowed(a), true);
  await a.closet.allowOpenai(false);
  assert.equal(await openaiAllowed(a), false, "OpenAI couldn't be stopped");

  // A sees their own things.
  assert.equal((await a.closet.garments()).length, 1);
  assert.ok(await readPhoto(a.id, photoId, "full"));
  const thumb = await readPhoto(a.id, photoId, "thumb");
  assert.ok(thumb && thumb.length < jpeg.length, "Thumbnails should be smaller");

  // B sees nothing of A's, even knowing every id.
  assert.deepEqual(await b.closet.garments(), []);
  assert.equal(await b.closet.body(), null);
  assert.equal(await b.closet.garment(tee), null);
  assert.deepEqual(await b.closet.outfit([tee]), { bodyPhotoId: null, openaiAllowed: false, garments: [] });
  for (const id of [photoId, bodyPhotoId]) {
    assert.equal(await readPhoto(b.id, id, "full"), null, "B can read A's photo");
    assert.equal(await readPhoto(b.id, id, "thumb"), null, "B can read A's thumbnail");
    await assert.rejects(b.closet.photo(id));
  }

  // Cut-outs: B can't start, finish, fail, drop or edit A's.
  const target = { garmentId: tee };
  const details = { name: "Mine now", category: "top", type: null, wornBy: null, colour: null, brand: null, size: null, price: null, sourceUrl: null } as const;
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
  await a.closet.setBodyPhoto(jpeg, false);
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
  // Saving a pick only works with your own clothes.
  assert.equal(await e.closet.savePick({ occasion: "work", weather: "mild", note: "" }, { name: "x", why: "x", garmentIds: [wish] }), false);
  assert.ok((await b.closet.styleCloset()).every((p) => p.id !== wish), "A wish was styled as if it were owned");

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

  // Selfies: only the drawn piece is kept, and it belongs to one person. A job's answer is only for whoever started it.
  const piecesBefore = (await e.closet.garments()).length;
  await e.closet.addDrawnGarment({ name: "Mustard Shirt", category: "top", type: "shirt", wornBy: "women", colour: "Mustard" }, webp);
  assert.equal((await e.closet.garments()).length, piecesBefore + 1);
  assert.equal((await b.closet.garments()).some((g) => g.name === "Mustard Shirt"), false);
  const job = startJob(e.id);
  finishJob(job, ["Mustard Shirt"], []);
  assert.equal(readJob(b.id, job), null, "Someone else can read a selfie's result");
  assert.equal(readJob(e.id, job)?.state, "done");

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
  await b.closet.setBodyPhoto(jpeg, false);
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

  // Showing looks. Nobody sees one until its owner says so, and the owner's word for someone is what counts.
  const [p, q, r] = await Promise.all([person(), person(), person()]);
  const befriend = async (x: typeof p, y: typeof p, kind: "friend" | "bestie" | "partner") =>
    y.closet.acceptInvite((await x.closet.inviteFriend(kind))!);
  await befriend(p, q, "bestie");
  await befriend(p, r, "friend");
  const topOf = (x: typeof p) => x.closet.addGarment({ name: "Top", category: "top" }, jpeg);
  const [topP, topQ, topR] = await Promise.all([p, q, r].map(topOf));
  const openLook = (await p.closet.startRender("shown", "sample", [topP]))!;
  await p.closet.finishRender(openLook, webp, true);
  const shownPhoto = (await p.closet.looks(openLook))[0].imageUrl!.split("/")[2];
  const sees = async (x: typeof p) => {
    const inList = (await x.closet.friendLooks(p.id)).length === 1;
    assert.equal(Boolean(await x.closet.friendPhoto(p.id, shownPhoto, "cutout")), inList, "The list and the picture disagree");
    return inList;
  };
  assert.deepEqual([await sees(q), await sees(r), await sees(b)], [false, false, false], "A new look isn't private");
  await q.closet.setAudience(openLook, "friends");
  assert.equal(await sees(q), false, "Someone showed themselves another person's look");
  await p.closet.setAudience(openLook, "besties");
  assert.deepEqual([await sees(q), await sees(r), await sees(b)], [true, false, false]);
  await r.closet.setFriendKind(p.id, "bestie");
  assert.equal(await sees(r), false, "Calling someone a bestie let them in");
  await r.closet.loveLook(openLook, true);
  await q.closet.loveLook(openLook, true);
  assert.equal((await p.closet.lovedBy(openLook)).length, 1, "Someone loved a look they can't see");
  assert.deepEqual(await q.closet.lovedBy(openLook), [], "Someone else can read who loved it");
  await p.closet.setAudience(openLook, "friends");
  assert.deepEqual([await sees(q), await sees(r), await sees(b)], [true, true, false]);
  await p.closet.setBodyPhoto(jpeg, false);
  const { bodyPhotoId: bodyP } = await p.closet.outfit([topP]);
  assert.equal(await q.closet.friendPhoto(p.id, bodyP!, "full"), null, "Showing a look gave away their own photo");

  // Looks together. Only with people who share, only with a yes from each, and only for those in it.
  assert.equal(await p.closet.startTogether("party", [b.id]), null, "A stranger was added");
  assert.equal(await p.closet.startTogether("party", []), null);
  const group = (await p.closet.startTogether("party", [q.id, r.id]))!;
  assert.deepEqual(await b.closet.togethers(group), []);
  assert.equal(await b.closet.joinTogether(group, [topQ]), false, "A stranger joined");
  assert.equal(await q.closet.joinTogether(group, [topP]), false, "Someone picked another person's clothes");
  await Promise.all([q, r].map((x) => x.closet.setBodyPhoto(jpeg, false)));
  assert.ok(await p.closet.joinTogether(group, [topP]));
  assert.ok(await q.closet.joinTogether(group, [topQ]));
  assert.equal(await p.closet.startTogetherPicture(group), null, "A picture was started before everyone agreed");
  assert.ok(await r.closet.joinTogether(group, [topR]));
  assert.equal(await q.closet.startTogetherPicture(group), null, "Someone who didn't start it spent the picture");
  const goes = await Promise.all([1, 2, 3].map(() => p.closet.startTogetherPicture(group)));
  assert.equal(goes.filter(Boolean).length, 1, "A double tap paid twice");
  assert.equal(goes.find(Boolean)!.length, 3);
  await p.closet.finishTogether(group, webp);
  for (const x of [p, q, r]) assert.ok(await x.closet.togetherPicture(group));
  assert.equal(await b.closet.togetherPicture(group), null, "A stranger saw the group picture");
  const groupPhoto = (await p.closet.togethers(group))[0].imageUrl!.split("v=")[1];
  assert.equal(await q.closet.friendPhoto(p.id, groupPhoto, "cutout"), null);
  await b.closet.leaveTogether(group);
  assert.ok(await p.closet.togetherPicture(group), "A stranger deleted the group picture");
  await q.closet.leaveTogether(group);
  assert.equal(await p.closet.togetherPicture(group), null, "Someone left but their picture stayed");
  assert.equal(await readPhoto(p.id, groupPhoto, "cutout"), null, "The group picture was left on the server");
  // Leaving while it's being made, stopping sharing, and deleting an account all end it too.
  const makeGroup = async () => {
    const id = (await p.closet.startTogether("work", [q.id]))!;
    await p.closet.joinTogether(id, [topP]);
    await q.closet.joinTogether(id, [topQ]);
    assert.ok(await p.closet.startTogetherPicture(id));
    return id;
  };
  const filesOfP = async () => (await readdir(folder(p.id))).length;
  const before = await filesOfP();
  const left = await makeGroup();
  await q.closet.leaveTogether(left);
  await p.closet.finishTogether(left, webp);
  assert.equal(await filesOfP(), before, "A picture arrived after someone left");
  const ended = await makeGroup();
  await p.closet.finishTogether(ended, webp);
  await q.closet.unfriend(p.id);
  assert.equal(await p.closet.togetherPicture(ended), null, "The group picture outlived the friendship");
  assert.equal(await sees(q), false, "A look outlived the friendship");
  await befriend(p, q, "partner");
  const last = await makeGroup();
  await p.closet.finishTogether(last, webp);
  await q.closet.deleteEverything();
  assert.deepEqual(await p.closet.togethers(last), []);
  assert.equal(await filesOfP(), before, "Deleting an account left its face in someone else's folder");
  await Promise.all([p, r].map((x) => x.closet.deleteEverything()));

  // Measurements belong to one person, and can be forgotten.
  const [tape, nosy] = await Promise.all([person(), person()]);
  const numbers = { height: 178, chest: 98, waist: 84, hips: null, foot: 26.5, section: "men", fit: "regular" } as const;
  await tape.closet.setMeasured(numbers);
  assert.deepEqual(await tape.closet.measured(), numbers);
  assert.equal(await nosy.closet.measured(), null, "Someone else read B's measurements");
  await nosy.closet.setMeasured(null);
  assert.ok(await tape.closet.measured(), "Someone else deleted B's measurements");
  await tape.closet.setMeasured(null);
  assert.equal(await tape.closet.measured(), null);
  await Promise.all([tape, nosy].map((x) => x.closet.deleteEverything()));

  // The diary: your own clothes, your own days, and friends never see what you paid.
  const [dora, eve] = await Promise.all([person(), person()]);
  const herTop = await dora.closet.addGarment({ name: "Top", category: "top", price: "₹999" }, jpeg);
  assert.equal(await eve.closet.wear([herTop], "2026-12-30", null), false, "Someone wore another person's clothes");
  assert.ok(await dora.closet.wear([herTop], "2026-12-30", null));
  assert.ok(await dora.closet.wear([herTop], "2026-12-30", null));
  assert.equal((await dora.closet.diary()).length, 1, "The same outfit was noted twice");
  assert.deepEqual(await eve.closet.diary(), []);
  await eve.closet.unwear((await dora.closet.diary())[0].id);
  assert.equal((await dora.closet.diary()).length, 1, "Someone else tore out a page");
  await eve.closet.acceptInvite((await dora.closet.inviteFriend("bestie"))!);
  assert.equal((await eve.closet.friendCloset(dora.id))!.garments[0].price, null, "A friend saw what it cost");
  await dora.closet.unwear((await dora.closet.diary())[0].id);
  assert.deepEqual(await dora.closet.diary(), []);
  await Promise.all([dora, eve].map((x) => x.closet.deleteEverything()));

  // Turning a suggestion down: about your own clothes, and nobody else can see or undo it.
  const [fussy, prying] = await Promise.all([person(), person()]);
  const [blouse, skirt] = [await fussy.closet.addGarment({ name: "Blouse", category: "top" }, jpeg), await fussy.closet.addGarment({ name: "Skirt", category: "bottom" }, jpeg)];
  assert.equal(await prying.closet.turnDown([blouse, skirt]), null, "Someone judged another person's clothes");
  const no = (await fussy.closet.turnDown([blouse, skirt]))!;
  await prying.closet.takeBackNo(no);
  assert.deepEqual((await fussy.closet.opinions()).disliked, [[blouse, skirt]]);
  assert.deepEqual(await prying.closet.opinions(), { liked: [], disliked: [] });
  for (const day of ["2026-12-01", "2026-12-05"]) assert.ok(await fussy.closet.wear([blouse, skirt], day, null));
  assert.deepEqual((await fussy.closet.opinions()).liked, [[blouse, skirt].sort()], "Wearing something again didn't count");
  await fussy.closet.takeBackNo(no);
  assert.deepEqual((await fussy.closet.opinions()).disliked, []);
  await Promise.all([fussy, prying].map((x) => x.closet.deleteEverything()));

  // Event rooms: friends only, a yes before anything shows, and only the clothes picked for it.
  const [host, guest, plusOne, crasher] = await Promise.all([person(), person(), person(), person()]);
  for (const x of [guest, plusOne]) await x.closet.acceptInvite((await host.closet.inviteFriend("bestie"))!);
  const hang = async (x: typeof host, name: string) => {
    const id = await x.closet.addGarment({ name, category: "one_piece" }, jpeg);
    await x.closet.finishCutout({ garmentId: id }, (await x.closet.startCutout({ garmentId: id }))!, webp);
    return id;
  };
  const [hostDress, guestDress, guestSecret] = [await hang(host, "Red"), await hang(guest, "Green"), await hang(guest, "Secret")];
  const plan = [{ name: "Haldi", occasion: "festival", day: "2027-01-10" }, { name: "Sangeet", occasion: "party", day: null }];
  assert.equal(await host.closet.startEvent("W", plan, [crasher.id]), null, "A stranger was invited");
  const room = (await host.closet.startEvent("W", plan, [guest.id, plusOne.id]))!;
  assert.equal(await guest.closet.eventRoom(room), null, "The room opened before a yes");
  assert.equal(await crasher.closet.joinEvent(room), false, "A stranger walked in");
  assert.ok(await guest.closet.joinEvent(room));
  const [haldi] = (await host.closet.eventRoom(room))!.parts;
  assert.equal(await plusOne.closet.setEventOutfit(haldi.id, [hostDress]), false, "Someone dressed before saying yes");
  assert.equal(await guest.closet.setEventOutfit(haldi.id, [hostDress]), false, "Someone wore another person's dress");
  assert.ok(await guest.closet.setEventOutfit(haldi.id, [guestDress]));
  const cutoutOf = async (x: typeof host, id: string) => (await x.closet.garment(id))!.imageUrl.split("/")[2];
  const [greenPicture, secretPicture] = [await cutoutOf(guest, guestDress), await cutoutOf(guest, guestSecret)];
  assert.ok(await host.closet.eventPhoto(room, greenPicture, "thumb"));
  assert.equal(await host.closet.eventPhoto(room, secretPicture, "thumb"), null, "The room showed clothes nobody picked");
  assert.equal(await plusOne.closet.eventPhoto(room, greenPicture, "thumb"), null, "The room showed clothes before a yes");
  assert.equal(await crasher.closet.eventPhoto(room, greenPicture, "thumb"), null);
  assert.equal(await guest.closet.askToEvent(room, crasher.id), false, "A guest brought someone");
  // Changing the plan: the host only, and what stays keeps its outfits.
  const [, sangeet] = (await host.closet.eventRoom(room))!.parts;
  assert.ok(await guest.closet.setEventOutfit(sangeet.id, [guestDress]));
  const rename = [{ id: haldi.id, name: "Haldi brunch", occasion: "festival", day: null }, { name: "Afterparty", occasion: "party", day: null }];
  assert.equal(await guest.closet.changeEvent(room, "Mine", rename), false, "A guest changed the plan");
  const elsewhere = (await crasher.closet.startEvent("X", plan, []))!;
  assert.ok(await crasher.closet.changeEvent(elsewhere, "X", [{ id: haldi.id, name: "Stolen", occasion: "party", day: null }]));
  assert.ok(await host.closet.changeEvent(room, "W2", rename));
  const changed = (await guest.closet.eventRoom(room))!;
  assert.deepEqual([changed.name, ...changed.parts.map((p) => `${p.name} ${p.outfits.length}`)], ["W2", "Haldi brunch 1", "Afterparty 0"]);
  await guest.closet.leaveEvent(room);
  assert.equal((await host.closet.eventRoom(room))!.parts[0].outfits.length, 0, "Someone left but their outfit stayed");
  assert.equal(await guest.closet.eventRoom(room), null);
  await plusOne.closet.joinEvent(room);
  await plusOne.closet.unfriend(host.id);
  assert.equal(await plusOne.closet.eventRoom(room), null, "The room outlived the friendship");
  await host.closet.leaveEvent(room);
  assert.deepEqual(await host.closet.events(), []);
  await Promise.all([host, guest, plusOne, crasher].map((x) => x.closet.deleteEverything()));

  // Borrowing: friends only, only the owner says yes, one at a time, and copies never outlive the friendship.
  const [owner, taker, rival, outsider] = await Promise.all([person(), person(), person(), person()]);
  for (const x of [taker, rival]) await x.closet.acceptInvite((await owner.closet.inviteFriend("bestie"))!);
  await outsider.closet.acceptInvite((await taker.closet.inviteFriend("friend"))!);
  const [saree, shawl, uncutTop] = [
    await hang(owner, "Saree"),
    await hang(owner, "Shawl"),
    await owner.closet.addGarment({ name: "Uncut", category: "top" }, jpeg),
  ];
  assert.equal(await outsider.closet.tryPiece(owner.id, saree), null, "A stranger tried on someone's saree");
  assert.equal(await taker.closet.tryPiece(owner.id, uncutTop), null, "A photo was copied, not a cut-out");
  const { id: loanId, copyId } = (await taker.closet.tryPiece(owner.id, saree))!;
  assert.equal((await taker.closet.tryPiece(owner.id, saree))!.copyId, copyId, "The same piece was copied twice");
  assert.equal((await taker.closet.notYetMine(copyId))!.owner!.id, owner.id);
  assert.deepEqual([await taker.closet.garments(), await taker.closet.wishes(), await owner.closet.loans()], [[], [], []], "Trying on left a trace");
  assert.equal(await taker.closet.gotWish(copyId), false, "Someone kept a friend's saree");
  assert.equal(await owner.closet.lend(loanId), false, "Lent without being asked");
  assert.ok(await taker.closet.askToBorrow(owner.id, saree, "2027-01-10"));
  assert.ok(await rival.closet.askToBorrow(owner.id, saree, null));
  assert.equal(await taker.closet.lend(loanId), false, "Someone lent themselves a saree");
  assert.equal(await rival.closet.lend(loanId), false);
  assert.ok(await owner.closet.lend(loanId));
  const rivalLoan = (await rival.closet.loans())[0].id;
  assert.equal(await owner.closet.lend(rivalLoan), false, "One saree went to two people");
  assert.equal((await taker.closet.garments())[0].id, copyId);
  assert.ok((await owner.closet.garments()).find((g) => g.id === saree)!.tag!.startsWith("With "));
  assert.ok(!(await owner.closet.styleCloset()).some((g) => g.id === saree), "Suggested something that's lent out");
  assert.deepEqual((await outsider.closet.friendCloset(taker.id))!.garments, [], "A borrowed saree was shown on");
  const copyPicture = (await taker.closet.garments())[0].imageUrl.split("/")[2];
  assert.equal(await outsider.closet.friendPhoto(taker.id, copyPicture, "thumb"), null);
  await taker.closet.removeGarment(copyId);
  await taker.closet.updateGarment(copyId, { ...(await taker.closet.garment(copyId))!.details, name: "Mine now" });
  assert.equal((await taker.closet.garments())[0].name, "Saree", "Someone changed or threw out a friend's saree");
  await outsider.closet.endLoan(loanId);
  await rival.closet.endLoan(loanId);
  assert.equal((await taker.closet.garments()).length, 1, "Someone else ended a loan");
  // Worn to an event and noted in the diary. After it goes back, the event forgets it and the diary doesn't.
  const party = (await taker.closet.startEvent("Party", [{ name: "Party", occasion: "party", day: null }], [outsider.id]))!;
  await outsider.closet.joinEvent(party);
  const partOf = async () => (await outsider.closet.eventRoom(party))!.parts[0];
  assert.ok(await taker.closet.setEventOutfit((await partOf()).id, [copyId]));
  assert.ok(await outsider.closet.eventPhoto(party, copyPicture, "thumb"));
  assert.ok(await taker.closet.wear([copyId], "2026-12-30", null));
  await owner.closet.endLoan(loanId);
  assert.deepEqual(await taker.closet.garments(), []);
  assert.deepEqual((await partOf()).outfits, [], "An event still shows a saree that went back");
  assert.equal(await outsider.closet.eventPhoto(party, copyPicture, "thumb"), null);
  assert.equal((await taker.closet.diaryPieces(await taker.closet.diary()))[0].name, "Saree", "The diary forgot a borrowed saree");
  assert.deepEqual(await outsider.closet.diaryPieces(await taker.closet.diary()), []);
  assert.equal(await taker.closet.garmentCount(), 0, "Clothes only tried on took up room in the closet");
  assert.ok(await owner.closet.lend(rivalLoan));
  await owner.closet.removeGarment(saree);
  assert.deepEqual([await rival.closet.garments(), await taker.closet.garment(copyId)], [[], null], "A copy outlived the piece");
  assert.equal(await readPhoto(taker.id, copyPicture, "cutout"), null, "A copy's picture was left behind");
  const second = (await taker.closet.tryPiece(owner.id, shawl))!;
  await owner.closet.unfriend(taker.id);
  assert.equal(await taker.closet.garment(second.copyId), null, "A copy outlived the friendship");
  // The suitcase: your own clothes, seen by nobody else, and it copes with what leaves the closet.
  const [packer, thief] = await Promise.all([person(), person()]);
  const [polo, slacks, beret] = await Promise.all(["Tee", "Jean", "Cap"].map((name) => packer.closet.addGarment({ name, category: "top" }, jpeg)));
  assert.equal(await thief.closet.packSuitcase([[polo, slacks]], []), false, "Someone packed another person's clothes");
  assert.equal(await packer.closet.packSuitcase([], []), false);
  assert.ok(await packer.closet.packSuitcase([[polo, slacks]], [beret]));
  await thief.closet.tickPacked(polo, true);
  assert.deepEqual((await packer.closet.suitcase())!.packed, [], "Someone else ticked things off");
  for (const [id, inside] of [[polo, true], [polo, true], [beret, true], [beret, false]] as const) await packer.closet.tickPacked(id, inside);
  assert.deepEqual((await packer.closet.suitcase())!.packed, [polo]);
  assert.equal(await thief.closet.suitcase(), null);
  await thief.closet.emptySuitcase();
  assert.ok(await packer.closet.packSuitcase([[polo]], [beret]));
  assert.deepEqual((await packer.closet.suitcase())!.packed, [polo], "Changing the plan unpacked everything");
  await packer.closet.removeGarment(polo);
  assert.deepEqual(await packer.closet.suitcase(), { looks: [], garmentIds: [beret], packed: [] });
  await packer.closet.emptySuitcase();
  assert.equal(await packer.closet.suitcase(), null);
  await Promise.all([packer, thief].map((x) => x.closet.deleteEverything()));

  // Poses: a new one for each look, and other people's looks have no say in it.
  const [model, bystander] = await Promise.all([person(), person()]);
  const [vest, vest2] = [await hang(model, "Vest"), await hang(bystander, "Vest")];
  await bystander.closet.startRender("elsewhere", "gemini", [vest2]);
  const stances: (string | null)[] = [];
  for (let i = 0; i < 4; i++) stances.push(await model.closet.markRunning((await model.closet.startRender(`pose ${i}`, "gemini", [vest]))!));
  assert.ok(stances.every(Boolean) && new Set(stances).size === 4, `The same pose came round too soon: ${stances}`);
  assert.equal(await bystander.closet.markRunning((await model.closet.looks())[0].id), null);
  // A first look in one of our outfits: theirs alone, has a name of its own, and puts nothing in anyone's closet.
  assert.equal(await bystander.closet.hasTriedOurs(), false);
  const ours = (await bystander.closet.startRender("ours", "gemini", [], "m-date"))!;
  assert.equal(await bystander.closet.startRender("ours", "gemini", [], "m-date"), null, "A double tap paid twice for a first look");
  await bystander.closet.finishRender(ours, webp, true);
  const oursLook = (await bystander.closet.looks(ours))[0];
  assert.deepEqual([oursLook.sample, oursLook.garments.map((g) => g.name), oursLook.canPose], ["m-date", ["Black polo and camel trousers"], false]);
  assert.deepEqual([await bystander.closet.hasTriedOurs(), await model.closet.hasTriedOurs()], [true, false]);
  assert.deepEqual(await model.closet.looks(ours), [], "Someone else saw a first look");
  assert.deepEqual((await bystander.closet.garments()).map((g) => g.name), ["Vest"], "Our outfit ended up in their closet");
  assert.deepEqual((await sharedLook((await bystander.closet.shareLook(ours))!))!.pieces, [{ name: "Black polo and camel trousers", brand: null, category: "one_piece" }]);
  const spent = { perDay: 1e9, ever: 1e9 };
  assert.equal(await model.closet.claimPicture({ ...spent, perPerson: null }, 1, true), null);
  assert.deepEqual(
    [await model.closet.budgetGone(spent), await model.closet.budgetGone({ ...spent, perDay: 1 }), await model.closet.budgetGone({ ...spent, ever: 1 })],
    [null, "today", "ever"],
    "A newcomer could be asked for a photo with no pictures left",
  );
  // Poses the app draws by itself: once for each look, counted for the day, and never charged to the person.
  const posing = (await model.closet.looks())[0].id;
  const midnightAgo = new Date(Date.now() - 60_000);
  assert.equal((await model.closet.looks(posing))[0].canPose, false, "An unfinished look was up for new poses");
  await model.closet.finishRender(posing, webp, true);
  assert.equal((await model.closet.looks(posing))[0].canPose, true);
  assert.equal(await bystander.closet.startViews(posing, "poses", true), null, "Someone else posed this look");
  const posers = await Promise.all([1, 2, 3].map(() => model.closet.startViews(posing, "poses", true)));
  assert.equal(posers.filter(Boolean).length, 1, "Two open tabs both paid for poses");
  const charged = (await model.closet.pictures()).used;
  assert.equal(await model.closet.claimPicture({ perDay: 1e9, ever: 1e9, perPerson: null }, 1, true), null);
  assert.equal((await model.closet.pictures()).used, charged, "Poses nobody asked for used up someone's pictures");
  assert.deepEqual([await model.closet.posedOnUs(midnightAgo), await bystander.closet.posedOnUs(midnightAgo)], [1, 0]);
  const posed = async () => (await model.closet.looks(posing))[0];
  assert.deepEqual([(await posed()).posing, (await posed()).canPose], [true, false]);
  await model.closet.failViews(posing, "poses");
  assert.equal((await posed()).canPose, false, "Poses that failed would be tried again on every visit");
  assert.equal((await model.closet.lookViews(posing)).find((v) => v.kind === "poses")!.state, "none");
  assert.ok(await model.closet.startViews(posing, "poses"), "They couldn't ask for poses themselves after that");
  await model.closet.finishViews(posing, "poses", [webp, webp, webp, webp], ["folded", "ankles", "cuff", "stride"]);
  assert.deepEqual((await posed()).stances.map((s) => s.pose).slice(1), ["folded", "ankles", "cuff", "stride"]);
  assert.equal((await model.closet.lookViews(posing)).find((v) => v.kind === "poses")!.pictures[0].name, "Arms folded");
  await Promise.all([model, bystander].map((x) => x.closet.deleteEverything()));

  // Public links: not for a look with a friend's piece until it's lent, and no way around that.
  const [giver2, wearer] = await Promise.all([person(), person()]);
  await wearer.closet.acceptInvite((await giver2.closet.inviteFriend("bestie"))!);
  const [sari, stole] = [await hang(giver2, "Sari"), await hang(giver2, "Stole")];
  const [sariTry, stoleTry] = [(await wearer.closet.tryPiece(giver2.id, sari))!, (await wearer.closet.tryPiece(giver2.id, stole))!];
  const plain = await hang(wearer, "Plain");
  const make = async (key: string, ids: string[]) => {
    const id = (await wearer.closet.startRender(key, "gemini", ids))!;
    await wearer.closet.finishRender(id, webp, true);
    return id;
  };
  const [ownLook, sariLook, bothLook] = [await make("own", [plain]), await make("sari", [sariTry.copyId]), await make("both", [sariTry.copyId, stoleTry.copyId])];
  assert.ok(await wearer.closet.shareLook(ownLook));
  assert.equal(await wearer.closet.shareLook(sariLook), null, "A sari nobody lent got a public link");
  assert.equal(await wearer.closet.startPoll([ownLook, sariLook]), null, "A sari nobody lent went to a public vote");
  assert.ok(await wearer.closet.lookCutouts(ownLook));
  assert.equal(await wearer.closet.lookCutouts(sariLook), null, "A sari nobody lent became a sticker");
  const duo = (await wearer.closet.startTogether("party", [giver2.id]))!;
  assert.equal(await wearer.closet.joinTogether(duo, [sariTry.copyId]), false, "A sari nobody lent went into a group picture");
  await wearer.closet.askToBorrow(giver2.id, sari, null);
  assert.equal(await wearer.closet.shareLook(sariLook), null, "Asking was enough for a link");
  await giver2.closet.lend(sariTry.id);
  assert.ok(await wearer.closet.shareLook(sariLook), "A lent sari still has no link");
  assert.ok(await wearer.closet.lookCutouts(sariLook), "A lent sari still has no sticker");
  assert.ok(await wearer.closet.joinTogether(duo, [sariTry.copyId]));
  const forParty = { occasion: "party", weather: "mild", note: "" } as const;
  assert.ok(await wearer.closet.savePick(forParty, { name: "Sari", why: "It suits.", garmentIds: [sariTry.copyId] }));
  const sariIdea = (await wearer.closet.ideas()).ideas[0].id;
  assert.ok(await wearer.closet.ideaCutouts(sariIdea));
  assert.ok(await wearer.closet.startPoll([ownLook, sariLook]));
  assert.equal(await wearer.closet.shareLook(bothLook), null, "One of two pieces was lent, and that was enough");
  await giver2.closet.endLoan(sariTry.id);
  assert.ok((await wearer.closet.looks(sariLook))[0].canSend, "A look made while it was lent lost its link");
  assert.equal(await wearer.closet.ideaCutouts(sariIdea), null, "Given back, and still a sticker");
  const lateLook = await make("late", [plain, sariTry.copyId]);
  assert.equal(await wearer.closet.shareLook(lateLook), null, "Given back, and new looks could still be linked");
  await giver2.closet.removeGarment(stole);
  assert.equal(await wearer.closet.shareLook(bothLook), null, "Deleting the piece opened the look up");
  await giver2.closet.unfriend(wearer.id);
  assert.equal(await wearer.closet.shareLook(lateLook), null, "Unfriending opened the look up");
  assert.equal(await wearer.closet.lookCutouts(lateLook), null, "Unfriending brought the sticker back");
  await Promise.all([giver2, wearer].map((x) => x.closet.deleteEverything()));

  // Trying on and unfriending at the same moment, or trying on what's just being thrown out.
  for (let i = 0; i < 6; i++) {
    const [giver, quick] = await Promise.all([person(), person()]);
    await quick.closet.acceptInvite((await giver.closet.inviteFriend("bestie"))!);
    const scarf = await hang(giver, "Scarf");
    const pause = new Promise((r) => setTimeout(r, i * 12));
    const end = async () => (await pause, i % 2 ? giver.closet.unfriend(quick.id) : giver.closet.removeGarment(scarf));
    const [made] = await Promise.all([quick.closet.tryPiece(giver.id, scarf), end()]);
    if (made) assert.equal(await quick.closet.garment(made.copyId), null, "A copy slipped through");
    assert.equal((await quick.closet.stylePieces()).length, 0);
    await giver.closet.deleteEverything();
    await quick.closet.deleteEverything();
  }
  const third = (await rival.closet.tryPiece(owner.id, shawl))!;
  const thirdPicture = (await rival.closet.garment(third.copyId))!.imageUrl.split("/")[2];
  await owner.closet.deleteEverything();
  assert.equal(await rival.closet.garment(third.copyId), null);
  assert.equal(await readPhoto(rival.id, thirdPicture, "cutout"), null, "A copy outlived the account");
  await Promise.all([taker, rival, outsider].map((x) => x.closet.deleteEverything()));

  // A restart in the middle of a picture: said at once, not counted, and the picture comes back.
  const unlucky = await person();
  const shirt = await unlucky.closet.addGarment({ name: "Shirt", category: "top" }, jpeg);
  const sleeve = await unlucky.closet.addGarment({ name: "Sleeve", category: "top" }, jpeg);
  await db().insert(pictureUse).values({ userId: unlucky.id, n: 3 });
  const stuck = (await unlucky.closet.startRender("stuck", "gemini", [shirt]))!;
  await unlucky.closet.markRunning(stuck);
  await unlucky.closet.startCutout({ garmentId: sleeve });
  await unlucky.closet.setBodyPhoto(jpeg, false);
  await unlucky.closet.startCutout("body");
  await tidyAfterRestart(new Date(Date.now() - 60_000));
  assert.equal((await unlucky.closet.looks(stuck))[0].state, "working", "Work that started after the restart was stopped");
  await tidyAfterRestart(new Date(Date.now() + 1000));
  assert.equal((await unlucky.closet.looks(stuck))[0].state, "failed");
  assert.ok((await unlucky.closet.findRender("stuck"))!.retryable);
  assert.equal((await unlucky.closet.pictures()).used, 1, "A picture lost to a restart was still charged");
  assert.equal((await unlucky.closet.uncut()).length, 3, "A cut-out lost to a restart isn't offered again");
  await unlucky.closet.deleteEverything();

  // Votes: only on your own finished looks, one per browser, and gone when they're ended or a look is deleted.
  const [asker, other] = await Promise.all([person(), person()]);
  const looksOf = async (x: typeof asker, n: number) =>
    Promise.all(
      Array.from({ length: n }, async (_, i) => {
        const top = await x.closet.addGarment({ name: `Top ${i}`, category: "top" }, jpeg);
        const id = (await x.closet.startRender(`poll ${i}`, "sample", [top]))!;
        await x.closet.finishRender(id, webp, true);
        return id;
      }),
    );
  const [one, two, three] = await looksOf(asker, 3);
  assert.equal(await other.closet.startPoll([one, two]), null, "Someone put another person's looks to a vote");
  assert.equal(await asker.closet.startPoll([one]), null);
  const ballot = (await asker.closet.startPoll([two, one]))!;
  assert.ok(ballot.length >= 24, "The vote's link is too easy to guess");
  assert.equal(await asker.closet.startPoll([one, two]), ballot, "Asking again lost the votes");
  const open = (await openPoll(ballot))!;
  assert.deepEqual(open.looks.map((l) => l.id).sort(), [one, two].sort());
  assert.equal(await open.picture(three), null, "A look that isn't in the vote was shown");
  const [v1, v2] = [randomUUID(), randomUUID()];
  assert.equal((await open.standing(v1)).counts, null, "The count showed before voting");
  assert.equal(await open.vote(v1, three, null), false);
  assert.ok(await open.vote(v1, one, "Priya"));
  assert.ok(await open.vote(v1, two, "Priya"));
  assert.ok(await open.vote(v2, two, null));
  assert.deepEqual((await open.standing(v1)).counts, { [one]: 0, [two]: 2 }, "Voting twice counted twice");
  assert.deepEqual((await asker.closet.pollResults([one, two]))!.votes[two], { n: 2, names: ["Priya"] });
  assert.equal(await other.closet.pollResults([one, two]), null, "Someone else read the votes");
  await other.closet.stopPoll(ballot);
  assert.ok(await openPoll(ballot), "Someone else ended the vote");
  await asker.closet.deleteLook(one);
  assert.equal(await openPoll(ballot), null, "A vote went on with one look");
  await asker.closet.stopPoll(ballot);
  for (const guess of ["", "null", one]) assert.equal(await openPoll(guess), null);
  await Promise.all([asker, other].map((x) => x.closet.deleteEverything()));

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
  assert.equal((await c.closet.pictures()).used, 4);
  await c.closet.refundPicture();
  assert.equal(await c.closet.claimPicture(share), null, "A refund didn't give a picture back");
  assert.equal(await c.closet.claimPicture(share), "person");
  const d = await person();
  await d.closet.refundPicture();
  assert.equal((await d.closet.pictures()).used, 0, "A refund went below zero or to the wrong person");
  assert.equal(await d.closet.claimPicture(share), null, "Someone else's use counted against them");
  assert.equal((await db().select().from(renderTally))[0].n, 6, "The shared count is off");

  // Several at once count in full or not at all, and making our own mistakes good costs them nothing.
  await db().delete(renderTally);
  const g = await person();
  assert.equal(await g.closet.claimPicture({ ...share, perPerson: 3 }, 2), null);
  assert.equal(await g.closet.claimPicture({ ...share, perPerson: 3 }, 2), "person", "Two were let in with room for one");
  assert.equal((await g.closet.pictures()).used, 2);
  assert.equal(await g.closet.claimPicture({ ...share, perPerson: 2 }, 1, true), null);
  assert.equal((await g.closet.pictures()).used, 2, "They paid for our mistake");
  assert.equal((await db().select().from(renderTally))[0].n, 3, "Our mistake wasn't counted in the shared budget");
  assert.equal(await g.closet.claimPicture({ ...share, ever: 4 }, 2), "ever", "A pair overshot the overall limit");
  assert.equal(await g.closet.claimPicture({ ...share, ever: 3 }, 1, true), "ever", "Our own mistakes broke the hard stop");
  await Promise.all([c, d, g].map((p) => p.closet.deleteEverything()));

  await checkPacks();

  console.log("Access rules, spending limits and packs hold.");
} finally {
  await Promise.all([a, b].map((p) => p.closet.deleteEverything()));
  await db().delete(renderTally);
  if (tally.length) await db().insert(renderTally).values(tally);
  await db().$client.end();
}

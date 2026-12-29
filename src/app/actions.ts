"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { endSession, requireSession, signInAsGuest, startGoogleSignIn } from "@/lib/auth";
import { isCategory, type Category } from "@/lib/categories";
import {
  claimCheck,
  claimRead,
  type Closet,
  type CutoutTarget,
  type FriendKind,
  type GarmentDetails,
  type ShopsFor,
} from "@/lib/closet";
import { cutOutGarment, cutOutPerson } from "@/lib/cutouts";
import { describeGarment, type Details } from "@/lib/describe";
import { env } from "@/lib/env";
import { normaliseImage, trimCutout } from "@/lib/images";
import { readProductPage } from "@/lib/import/product-page";
import { parsePublicUrl, safeFetch } from "@/lib/import/safe-fetch";
import { guessCategory } from "@/lib/guess-category";
import { nextPath } from "@/lib/next-path";
import { coversYou, outfitProblem } from "@/lib/outfit";
import { thinkOfOutfits } from "@/lib/ideas";
import { isOccasion, isWeather, type Ask } from "@/lib/occasions";
import { screenClothes, screenPerson } from "@/lib/screen";
import { suggestPieces } from "@/lib/suggest";
import { tryOnProvider } from "@/lib/tryon";
import type { TryOnProvider } from "@/lib/tryon/types";
import { isUuid } from "@/lib/uuid";

export type FormState = { error: string } | null;

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_PAGE_BYTES = 5 * 1024 * 1024;
const MAX_ATTEMPTS = 3;

export async function signInWithGoogle(_: FormState, formData: FormData): Promise<FormState> {
  const next = nextPath(formData.get("next"));
  if (env.google) redirect(await startGoogleSignIn(next));
  // Without Google's keys the button is a mock, so the app can be tried on any machine.
  const problem = await signInAsGuest();
  if (problem) return problem;
  redirect(next);
}

export async function signOut() {
  await requireSession();
  await endSession();
  redirect("/welcome");
}

async function readPhoto(formData: FormData) {
  const file = formData.get("photo");
  if (!(file instanceof File) || !file.size) return null;
  return normaliseImage(Buffer.from(await file.arrayBuffer())).catch(() => null);
}

/**
 * Refuses photos that don't belong here, before they are saved. If the check can't run, the photo isn't
 * saved either. Without an AI key there is nothing to check with, and nothing is ever sent to an AI.
 */
async function refusePhoto(photo: Buffer, screen: (photo: Buffer) => Promise<string | null>): Promise<FormState> {
  if (!env.geminiApiKey) return null;
  if (!(await claimCheck(env.checksPerDay))) return { error: "We can't check any more photos today. Try again tomorrow." };
  try {
    const reason = await screen(photo);
    return reason ? { error: reason } : null;
  } catch (error) {
    console.error("Photo check failed:", error);
    return { error: "We couldn't check this photo just now. Try again in a minute." };
  }
}

function readDetails(formData: FormData): GarmentDetails | FormState {
  const read = (key: string, max: number) =>
    String(formData.get(key) ?? "")
      .trim()
      .slice(0, max) || null;
  const category = formData.get("category");
  if (!isCategory(category)) return { error: "Choose what kind of clothing this is." };
  const link = read("source_url", 2000);
  let sourceUrl: string | null = null;
  try {
    sourceUrl = link && parsePublicUrl(link).href;
  } catch {
    return { error: "That shop link doesn't look right. Copy it again, or clear it." };
  }
  return {
    name: read("name", 120) ?? "Untitled",
    category,
    colour: read("colour", 40),
    brand: read("brand", 60),
    size: read("size", 20),
    sourceUrl,
  };
}

export async function addGarment(formData: FormData): Promise<FormState> {
  const details = readDetails(formData);
  if (!details || "error" in details) return details;
  const image = await readPhoto(formData);
  if (!image) return { error: "That photo couldn't be read. Try a JPEG or PNG." };
  const { closet } = await requireSession();
  const full = await closetFull(closet);
  if (full) return full;
  const refused = await refusePhoto(image, screenClothes);
  if (refused) return refused;
  const wished = formData.get("wished") === "yes";
  const price = String(formData.get("price") ?? "").slice(0, 30) || null;
  const garmentId = await closet.addGarment({ ...details, wished, price: wished ? price : null }, image);
  // Wishes keep the shop's photo, which saves a picture until the piece is really theirs.
  if (wished) redirect("/wishlist");
  await cutOut(closet, [{ garmentId }]);
  redirect("/");
}

async function closetFull(closet: Closet): Promise<FormState> {
  if ((await closet.garmentCount()) < env.maxGarments) return null;
  return { error: `Your closet is full at ${env.maxGarments} pieces. Remove something you never wear.` };
}

/** Puts a shop's piece straight on the wishlist. If anything is missing, the add screen asks for it. */
export async function addWish(_: FormState, formData: FormData): Promise<FormState> {
  const url = String(formData.get("url") ?? "").trim();
  if (!url) return { error: "Paste a link first." };
  const { closet } = await requireSession();
  try {
    parsePublicUrl(url);
  } catch {
    return { error: "That link doesn't look right. Copy it again from the shop." };
  }
  const full = await closetFull(closet);
  if (full) return full;

  const byHand = `/add?${new URLSearchParams({ url, want: "1" })}`;
  const product = await fetchProduct(url).catch((error) => {
    console.warn("Link import failed:", error);
    return null;
  });
  if (!product?.image) redirect(byHand);
  const { image, ...known } = product;
  const [refused, seen] = await Promise.all([
    refusePhoto(image, screenClothes),
    env.geminiApiKey && (await claimRead(env.readsPerDay)) ? describeGarment(image).catch(() => null) : null,
  ]);
  if (refused) return refused;
  const category = guessCategory(known.name ?? "") ?? seen?.category;
  if (!category) redirect(byHand);
  await closet.addGarment(
    {
      name: known.name ?? seen?.name ?? "Untitled",
      category,
      brand: known.brand ?? seen?.brand ?? null,
      colour: known.colour ?? seen?.colour ?? null,
      price: known.price,
      sourceUrl: parsePublicUrl(url).href,
      wished: true,
    },
    image,
  );
  refresh();
  return null;
}

/** They bought it: moves it to the closet and hangs it up properly. */
export async function gotWish(id: string): Promise<FormState> {
  const { closet } = await requireSession();
  if (!(await closet.gotWish(id))) return null;
  await cutOut(closet, [{ garmentId: id }]);
  redirect("/");
}

export async function updateGarment(id: string, _: FormState, formData: FormData): Promise<FormState> {
  const details = readDetails(formData);
  if (!details || "error" in details) return details;
  const { closet } = await requireSession();
  await closet.updateGarment(id, details);
  redirect((await closet.garment(id))?.wished ? "/wishlist" : "/");
}

/** Reads the colour, brand and so on from a photo. Null when it can't: people can always type them in. */
export async function describePhoto(formData: FormData): Promise<Details | null> {
  await requireSession();
  if (!env.geminiApiKey) return null;
  const image = await readPhoto(formData);
  if (!image || !(await claimRead(env.readsPerDay))) return null;
  return describeGarment(image).catch((error) => {
    console.warn("Reading a photo failed:", error);
    return null;
  });
}

export type LinkDetails = { error: string } | (Pick<Details, "name" | "brand" | "colour"> & { price: string | null; photo: string | null });

/** Finds the photo and details on a shop's page, so the person can see them before adding the piece. */
export async function readShopLink(url: string): Promise<LinkDetails> {
  // Signed-in people only, so this can't be used as an open proxy.
  await requireSession();
  const product = await fetchProduct(url).catch((error) => {
    console.warn("Link import failed:", error);
    return null;
  });
  if (!product || !(product.image || product.name)) {
    return { error: "This shop wouldn't open its page to us. Take a screenshot of the item and add that instead." };
  }
  const { image, ...details } = product;
  return { ...details, photo: image && `data:image/jpeg;base64,${image.toString("base64")}` };
}

async function fetchProduct(url: string) {
  const page = await safeFetch(url, { accept: "text/html,image/*;q=0.9", maxBytes: MAX_IMAGE_BYTES });
  if (page.contentType.startsWith("image/")) {
    return { name: null, brand: null, colour: null, price: null, image: await normaliseImage(page.body) };
  }
  if (page.body.length > MAX_PAGE_BYTES) return null;

  const { images, ...details } = readProductPage(page.body.toString("utf8"), page.url);
  for (const src of images.slice(0, 3)) {
    try {
      const { body } = await safeFetch(src, { accept: "image/*", maxBytes: MAX_IMAGE_BYTES });
      return { ...details, image: await normaliseImage(body) };
    } catch (error) {
      console.warn("Product image failed:", error);
    }
  }
  return { ...details, image: null };
}

export async function deleteGarment(id: string) {
  const { closet } = await requireSession();
  await closet.removeGarment(id);
  refresh();
}

/** Makes cut-outs of everything that hasn't had one: what was added before cut-outs existed. */
export async function cutOutEverything(): Promise<FormState> {
  const { closet } = await requireSession();
  const problem = await cutOut(closet, await closet.uncut());
  refresh();
  return problem;
}

export async function cutOutAgain(garmentId: string): Promise<FormState> {
  const { closet } = await requireSession();
  const problem = await cutOut(closet, [{ garmentId }]);
  refresh();
  return problem;
}

export async function showPhotoInstead(garmentId: string) {
  const { closet } = await requireSession();
  await closet.dropCutout(garmentId);
  refresh();
}

/** Starts cut-outs that finish after the response is sent. Without an AI key, photos simply stay as they are. */
async function cutOut(closet: Closet, targets: CutoutTarget[]): Promise<FormState> {
  if (!env.geminiApiKey) return null;
  const jobs: { target: CutoutTarget; photoId: string }[] = [];
  let problem: FormState = null;
  for (const target of targets) {
    const photoId = await closet.startCutout(target);
    if (!photoId) continue;
    const limited = await claimPicture(closet);
    if (limited) {
      await closet.cancelCutout(target, photoId);
      problem = { error: limited };
      break;
    }
    jobs.push({ target, photoId });
  }
  after(async () => {
    // A few at a time, so a full closet doesn't trip Google's rate limit.
    const next = async (): Promise<void> => {
      const job = jobs.shift();
      if (!job) return;
      await runCutout(closet, job.target, job.photoId);
      return next();
    };
    await Promise.all([next(), next(), next()]);
  });
  return problem;
}

async function runCutout(closet: Closet, target: CutoutTarget, photoId: string) {
  try {
    const photo = await closet.photo(photoId);
    const garment = target === "body" ? null : await closet.garment(target.garmentId);
    if (target !== "body" && !garment) return await closet.refundPicture(); // Removed in the meantime.
    const picture = await trimCutout(await (garment ? cutOutGarment(photo, garment.category) : cutOutPerson(photo)));
    if (!picture) throw new Error("The background wasn't see-through");
    await closet.finishCutout(target, photoId, picture);
  } catch (error) {
    console.error("Cut-out failed:", error);
    await closet.failCutout(target, photoId);
    await closet.refundPicture();
  }
}

export async function saveBodyPhoto(_: FormState, formData: FormData): Promise<FormState> {
  if (formData.get("consent") !== "on") return { error: "Tick the box to agree before saving your photo." };
  const image = await readPhoto(formData);
  if (!image) return { error: "That photo couldn't be read. Try a JPEG or PNG." };
  const { closet } = await requireSession();
  const refused = await refusePhoto(image, screenPerson);
  if (refused) return refused;
  await closet.setBodyPhoto(image);
  await cutOut(closet, ["body"]);
  redirect("/");
}

/** Starts a try-on, or opens the existing one if this exact look was already made. */
export async function createLook(garmentIds: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  const started = await startLook(closet, garmentIds);
  if ("error" in started) return started;
  redirect(`/looks/${started.lookId}`);
}

/** Starts a try-on without leaving the page: for wishes and outfit ideas. */
export async function tryHere(garmentIds: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  const started = await startLook(closet, garmentIds);
  refresh();
  return "error" in started ? started : null;
}

async function startLook(closet: Closet, garmentIds: string[]): Promise<{ error: string } | { lookId: string }> {
  const { bodyPhotoId, garments } = await closet.outfit(garmentIds.slice(0, 10));
  if (!bodyPhotoId) return { error: "Add a photo of yourself first." };
  const problem = outfitProblem(garments.map((g) => g.category));
  if (problem) return { error: problem };

  const provider = tryOnProvider();
  const cacheKey = createHash("sha256")
    .update(JSON.stringify([provider.id, bodyPhotoId, garments.map((g) => g.id).sort()]))
    .digest("hex");

  const existing = await closet.findRender(cacheKey);
  if (existing && !existing.retryable) return { lookId: existing.id };
  if (existing && existing.attempts >= MAX_ATTEMPTS) {
    return { error: "This look has failed three times. Try different clothes or a new photo of yourself." };
  }
  const limited = await limitReached(closet, provider);
  if (limited) return { error: limited };

  let renderId: string;
  if (existing) {
    renderId = existing.id;
    if (!(await closet.retryRender(existing.id, existing.attempts))) {
      await closet.refundPicture(); // A double tap got here first.
      return { lookId: renderId };
    }
  } else {
    const started = await closet.startRender(
      cacheKey,
      provider.id,
      garments.map((g) => g.id),
    );
    if (!started) {
      await closet.refundPicture(); // A double tap got here first.
      const theirs = await closet.findRender(cacheKey);
      return theirs ? { lookId: theirs.id } : { error: "That didn't start. Try again." };
    }
    renderId = started;
  }

  after(() => runRender({ closet, provider, renderId, bodyPhotoId, garments }));
  return { lookId: renderId };
}

async function limitReached(closet: Closet, provider: TryOnProvider) {
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);
  if ((await closet.rendersSince(midnight)) >= env.rendersPerUserPerDay) {
    return "You've used all of today's try-ons. Come back tomorrow.";
  }
  if (provider.id === "sample") return null; // Free, so there's no budget to protect.
  return claimPicture(closet);
}

/** Pays for one AI picture out of the budget, or says why it can't. */
async function claimPicture(closet: Closet) {
  const { rendersTotalPerDay: perDay, rendersEver: ever, picturesPerPerson: perPerson } = env;
  const limit = await closet.claimPicture({ perDay, ever, perPerson });
  if (limit === "person") return `You've used all ${perPerson} of your AI pictures. Your closet and saved looks still work.`;
  if (limit === "ever") return "Flamingle has used up its picture budget for now. Your closet still works.";
  if (limit === "today") return "Flamingle has made all the pictures it can for today. Come back tomorrow.";
  return null;
}

type RenderJob = {
  closet: Closet;
  provider: TryOnProvider;
  renderId: string;
  bodyPhotoId: string;
  garments: { name: string; category: Category; photoId: string }[];
};

// Runs in the same process after the response is sent. Good enough for early use: a crash shows up as a
// failed look the person can retry. Move this into a job queue once there is real traffic.
async function runRender({ closet, provider, renderId, bodyPhotoId, garments }: RenderJob) {
  try {
    await closet.markRunning(renderId);
    const [person, ...images] = await Promise.all(
      [bodyPhotoId, ...garments.map((g) => g.photoId)].map((id) => closet.photo(id)),
    );
    const result = await provider.tryOn({
      person,
      garments: garments.map((g, i) => ({ image: images[i], category: g.category, name: g.name })),
    });
    const cutout = await trimCutout(result);
    await closet.finishRender(renderId, cutout ?? (await normaliseImage(result)), Boolean(cutout));
  } catch (error) {
    console.error(`Render ${renderId} failed:`, error);
    await closet.failRender(renderId, "The try-on didn't work this time.");
    if (provider.id !== "sample") await closet.refundPicture();
  }
}

/** Asks for the pieces that would do the most for this closet. */
export async function suggest(shopsFor: ShopsFor): Promise<FormState> {
  if (!["men", "women", "both"].includes(shopsFor)) return { error: "Choose what you shop for." };
  const { closet } = await requireSession();
  if (!env.geminiApiKey) return { error: "Suggestions need an AI key, and this copy of the app doesn't have one." };
  if (!(await claimRead(env.readsPerDay))) return { error: "That's all the suggestions for today. Come back tomorrow." };
  const owned = await closet.garments();
  try {
    const items = await suggestPieces(owned, shopsFor);
    if (!items.length) throw new Error("No usable suggestions");
    await closet.saveSuggestions({ shopsFor, items, basedOn: owned.map((g) => g.id).join() });
  } catch (error) {
    console.error("Suggestions failed:", error);
    return { error: "No ideas came back this time. Try again." };
  }
  refresh();
  return null;
}

/** Puts together outfits for an occasion from what they own. */
export async function askForIdeas({ occasion, weather, note }: Ask): Promise<FormState> {
  if (!isOccasion(occasion) || !isWeather(weather)) return { error: "Choose an occasion first." };
  const ask: Ask = { occasion, weather, note: String(note ?? "").trim().slice(0, 140) };
  const { closet } = await requireSession();
  if (!env.geminiApiKey) return { error: "Ideas need an AI key, and this copy of the app doesn't have one." };
  const owned = await closet.garments();
  if (!coversYou(owned.map((g) => g.category))) return { error: "Add a top and a bottom first, or a one-piece." };
  if (!(await claimRead(env.readsPerDay))) return { error: "That's all the ideas for today. Come back tomorrow." };

  const { ideas } = await closet.ideas();
  const seen = ideas.filter((i) => i.ask.occasion === occasion).map((i) => i.garments.map((g) => g.id));
  try {
    const found = await thinkOfOutfits(owned, ask, seen);
    if (!found.ideas.length) {
      return seen.length
        ? { error: "That's every outfit your closet can make for this. Add a piece or two for more." }
        : { error: "No outfits came back this time. Try again." };
    }
    await closet.saveIdeas(ask, found.ideas, found.missing);
  } catch (error) {
    console.error("Ideas failed:", error);
    return { error: "No outfits came back this time. Try again." };
  }
  refresh();
  return null;
}

export async function keepIdea(id: string, saved: boolean) {
  const { closet } = await requireSession();
  if (isUuid(id)) await closet.keepIdea(id, Boolean(saved));
  refresh();
}

/** Lets anyone with the link see one look. */
export async function shareLook(id: string): Promise<{ error: string } | { link: string }> {
  const { closet } = await requireSession();
  const token = isUuid(id) ? await closet.shareLook(id) : null;
  if (!token) return { error: "This look can't be shared yet." };
  refresh();
  return { link: new URL(`/s/${token}`, env.appUrl).href };
}

export async function stopSharingLook(id: string) {
  const { closet } = await requireSession();
  if (isUuid(id)) await closet.stopSharingLook(id);
  refresh();
}

/** Makes a one-time link that joins two closets once the other person agrees. */
export async function inviteFriend(kind: FriendKind): Promise<{ error: string } | { link: string }> {
  if (kind !== "partner" && kind !== "friend") return { error: "Choose partner or friend." };
  const { closet } = await requireSession();
  const token = await closet.inviteFriend(kind);
  if (!token) return { error: "You have ten links waiting to be used. They run out after 7 days." };
  return { link: new URL(`/join/${token}`, env.appUrl).href };
}

export async function acceptInvite(token: string): Promise<FormState> {
  const { closet } = await requireSession();
  const friendId = await closet.acceptInvite(String(token));
  if (!friendId) return { error: "This link has been used or has run out. Ask for a new one." };
  redirect(`/people/${friendId}`);
}

export async function unfriend(friendId: string) {
  const { closet } = await requireSession();
  if (isUuid(friendId)) await closet.unfriend(friendId);
  redirect("/people");
}

/** Removes every photo, garment, look and the account itself. */
export async function deleteEverything() {
  const { closet } = await requireSession();
  await endSession();
  await closet.deleteEverything();
  redirect("/welcome");
}

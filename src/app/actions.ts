"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { endSession, requireSession, signInAsGuest, startGoogleSignIn } from "@/lib/auth";
import { isCategory, type Category } from "@/lib/categories";
import { claimRead, type Closet, type CutoutTarget, type GarmentDetails } from "@/lib/closet";
import { cutOutGarment, cutOutPerson } from "@/lib/cutouts";
import { describeGarment, type Details } from "@/lib/describe";
import { env } from "@/lib/env";
import { normaliseImage, trimCutout } from "@/lib/images";
import { readProductPage } from "@/lib/import/product-page";
import { parsePublicUrl, safeFetch } from "@/lib/import/safe-fetch";
import { nextPath } from "@/lib/next-path";
import { outfitProblem } from "@/lib/outfit";
import { tryOnProvider } from "@/lib/tryon";
import type { TryOnProvider } from "@/lib/tryon/types";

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
  if ((await closet.garmentCount()) >= env.maxGarments) {
    return { error: `Your closet is full at ${env.maxGarments} pieces. Remove something you never wear.` };
  }
  const garmentId = await closet.addGarment(details, image);
  await cutOut(closet, [{ garmentId }]);
  redirect("/");
}

export async function updateGarment(id: string, _: FormState, formData: FormData): Promise<FormState> {
  const details = readDetails(formData);
  if (!details || "error" in details) return details;
  const { closet } = await requireSession();
  await closet.updateGarment(id, details);
  redirect("/");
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

export type LinkDetails = { error: string } | (Pick<Details, "name" | "brand" | "colour"> & { photo: string | null });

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
    return { name: null, brand: null, colour: null, image: await normaliseImage(page.body) };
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
  await closet.setBodyPhoto(image);
  await cutOut(closet, ["body"]);
  redirect("/");
}

/** Starts a try-on, or opens the existing one if this exact look was already made. */
export async function createLook(garmentIds: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  const { bodyPhotoId, garments } = await closet.outfit(garmentIds.slice(0, 10));
  if (!bodyPhotoId) return { error: "Add a photo of yourself first." };
  const problem = outfitProblem(garments.map((g) => g.category));
  if (problem) return { error: problem };

  const provider = tryOnProvider();
  const cacheKey = createHash("sha256")
    .update(JSON.stringify([provider.id, bodyPhotoId, garments.map((g) => g.id).sort()]))
    .digest("hex");

  const existing = await closet.findRender(cacheKey);
  if (existing && !existing.retryable) redirect(`/looks/${existing.id}`);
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
      redirect(`/looks/${renderId}`);
    }
  } else {
    const started = await closet.startRender(
      cacheKey,
      provider.id,
      garments.map((g) => g.id),
    );
    if (!started) {
      await closet.refundPicture(); // A double tap got here first.
      redirect("/looks");
    }
    renderId = started;
  }

  after(() => runRender({ closet, provider, renderId, bodyPhotoId, garments }));
  redirect(`/looks/${renderId}`);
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

/** Removes every photo, garment, look and the account itself. */
export async function deleteEverything() {
  const { closet } = await requireSession();
  await endSession();
  await closet.deleteEverything();
  redirect("/welcome");
}

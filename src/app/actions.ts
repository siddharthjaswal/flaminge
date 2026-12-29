"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { endSession, requireSession, signInAsGuest, startGoogleSignIn } from "@/lib/auth";
import { isCategory, type Category } from "@/lib/categories";
import { claimPaidRender, type Closet } from "@/lib/closet";
import { env } from "@/lib/env";
import { normaliseImage } from "@/lib/images";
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

export async function addGarment(formData: FormData): Promise<FormState> {
  const category = formData.get("category");
  if (!isCategory(category)) return { error: "Choose what kind of clothing this is." };
  const image = await readPhoto(formData);
  if (!image) return { error: "That photo couldn't be read. Try a JPEG or PNG." };
  const name = String(formData.get("name") ?? "")
    .trim()
    .slice(0, 120);
  const link = String(formData.get("source_url") ?? "");
  const { closet } = await requireSession();
  if ((await closet.garmentCount()) >= env.maxGarments) {
    return { error: `Your closet is full at ${env.maxGarments} pieces. Remove something you never wear.` };
  }
  const sourceUrl = link ? parsePublicUrl(link).href : undefined;
  await closet.addGarment({ name: name || "Untitled", category, sourceUrl }, image);
  redirect("/");
}

export type LinkPhoto = { error: string } | { name: string | null; photo: string };

/** Finds the photo on a shop's page, so the person can see it before adding it. */
export async function findLinkPhoto(url: string): Promise<LinkPhoto> {
  // Signed-in people only, so this can't be used as an open proxy.
  await requireSession();
  const product = await fetchProduct(url).catch((error) => {
    console.warn("Link import failed:", error);
    return null;
  });
  if (!product) {
    return { error: "This shop wouldn't share its photo. Take a screenshot of the item and add that instead." };
  }
  return { name: product.name, photo: `data:image/jpeg;base64,${product.image.toString("base64")}` };
}

async function fetchProduct(url: string) {
  const page = await safeFetch(url, { accept: "text/html,image/*;q=0.9", maxBytes: MAX_IMAGE_BYTES });
  if (page.contentType.startsWith("image/")) return { name: null, image: await normaliseImage(page.body) };
  if (page.body.length > MAX_PAGE_BYTES) return null;

  const { name, images } = readProductPage(page.body.toString("utf8"), page.url);
  for (const src of images.slice(0, 3)) {
    try {
      const { body } = await safeFetch(src, { accept: "image/*", maxBytes: MAX_IMAGE_BYTES });
      return { name, image: await normaliseImage(body) };
    } catch (error) {
      console.warn("Product image failed:", error);
    }
  }
  return null;
}

export async function deleteGarment(id: string) {
  const { closet } = await requireSession();
  await closet.removeGarment(id);
  refresh();
}

export async function saveBodyPhoto(_: FormState, formData: FormData): Promise<FormState> {
  if (formData.get("consent") !== "on") return { error: "Tick the box to agree before saving your photo." };
  const image = await readPhoto(formData);
  if (!image) return { error: "That photo couldn't be read. Try a JPEG or PNG." };
  const { closet } = await requireSession();
  await closet.setBodyPhoto(image);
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
    if (!(await closet.retryRender(existing.id, existing.attempts))) redirect(`/looks/${renderId}`);
  } else {
    const started = await closet.startRender(
      cacheKey,
      provider.id,
      garments.map((g) => g.id),
    );
    if (!started) redirect("/looks"); // A double tap got here first.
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
  const used = await claimPaidRender({ perDay: env.rendersTotalPerDay, ever: env.rendersEver });
  if (used === "ever") return "Flamingle has used up its try-on budget for now. Your closet still works.";
  if (used === "today") return "Try-ons are full for today. Come back tomorrow.";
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
    await closet.finishRender(renderId, await normaliseImage(result));
  } catch (error) {
    console.error(`Render ${renderId} failed:`, error);
    await closet.failRender(renderId, "The try-on didn't work this time.");
  }
}

/** Removes every photo, garment, look and the account itself. */
export async function deleteEverything() {
  const { closet } = await requireSession();
  await endSession();
  await closet.deleteEverything();
  redirect("/welcome");
}

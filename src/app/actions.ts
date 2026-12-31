"use server";

import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { endSession, requireSession, signInAsGuest, startGoogleSignIn } from "@/lib/auth";
import { isCategory } from "@/lib/categories";
import {
  claimCheck,
  claimRead,
  MOST_GUESTS,
  MOST_PARTS,
  openPoll,
  type Audience,
  type Closet,
  type CutoutTarget,
  type FriendKind,
  type GarmentDetails,
} from "@/lib/closet";
import { cutOutGarment, cutOutPerson, cutOutPlain, cutOutSheet, isSameGarment, PER_SHEET } from "@/lib/cutouts";
import { isTypeId, isWornBy, OTHER, typeOf, type Kind } from "@/lib/clothing-types";
import { describeGarment, type Details, type Hints, type MostlyFor } from "@/lib/describe";
import { firstOutfit, outfitPicture } from "@/lib/first-outfits";
import { drawTogether } from "@/lib/draw-together";
import { drawViews } from "@/lib/draw-views";
import { boughtLeft, canBuyPacks, env, startOfDay } from "@/lib/env";
import { normaliseImage, splitSheet, trimCutout } from "@/lib/images";
import { readProductPage } from "@/lib/import/product-page";
import { parsePublicUrl, safeFetch } from "@/lib/import/safe-fetch";
import { guessCategory } from "@/lib/guess-category";
import { report } from "@/lib/monitor";
import { nextPath } from "@/lib/next-path";
import { coversYou, MOST_AT_ONCE, outfitProblem, outfitsFrom } from "@/lib/outfit";
import { thinkOfOutfits } from "@/lib/ideas";
import { packOf } from "@/lib/packs";
import { startPurchase } from "@/lib/purchases";
import { POSES, posesToDraw, spreadPoses, type PoseId } from "@/lib/poses";
import { isOccasion, isWeather, type Ask, type Occasion, type Weather } from "@/lib/occasions";
import { dayOf, daysBetween, isDay } from "@/lib/style/diary";
import { scoreOutfit, style } from "@/lib/style/score";
import { NO_BODY, plausible, type Body, type Measured } from "@/lib/style/sizes";
import { screenClothes, screenPerson, screenSelfie } from "@/lib/screen";
import { drawFromSelfie, readSelfie, type SelfiePiece } from "@/lib/selfie";
import { finishJob, readJob, startJob, type SelfieJob } from "@/lib/selfie-jobs";
import { respell, saysLittle, tidyBrand, tidySize, titleCase } from "@/lib/tidy";
import { tryOnProvider } from "@/lib/tryon";
import type { TryOnProvider } from "@/lib/tryon/types";
import { isUuid } from "@/lib/uuid";
import { isViewKind, type ViewKind } from "@/lib/views";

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

const readPhoto = (formData: FormData) => openPhoto(formData.get("photo"));
async function openPhoto(file: FormDataEntryValue | null) {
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
    await report("Checking a photo", error);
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
  const type = formData.get("type");
  const wornBy = formData.get("worn_by");
  const [colour, brand, size] = [read("colour", 40), read("brand", 60), read("size", 20)];
  const link = read("source_url", 2000);
  let sourceUrl: string | null = null;
  try {
    sourceUrl = link && parsePublicUrl(link).href;
  } catch {
    return { error: "That shop link doesn't look right. Copy it again, or clear it." };
  }
  return {
    name: titleCase(read("name", 120) ?? typeOf(String(type))?.label ?? "Untitled"),
    category,
    type: isTypeId(type) && (type === OTHER || typeOf(type)?.category === category) ? type : null,
    wornBy: isWornBy(wornBy) ? wornBy : null,
    colour: colour && titleCase(colour),
    brand: brand && tidyBrand(brand),
    size: size && tidySize(size),
    price: read("price", 30),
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
  const garmentId = await closet.addGarment({ ...details, wished }, image);
  // Wishes keep the shop's photo, which saves a picture until the piece is really theirs.
  if (wished) redirect("/wishlist");
  await cutOut(closet, [{ garmentId }]);
  redirect("/");
}

/**
 * Adds a few pieces at once and cuts them out together, which is cheaper. Says what went wrong with each,
 * in order, or null for the ones that are in.
 */
export async function addSeveral(formData: FormData): Promise<FormState[]> {
  const { closet } = await requireSession();
  const pieces = severalPhotos(formData);
  const details = pieces.map((_, i) => {
    const own = new FormData();
    for (const key of ["name", "category", "type", "worn_by", "colour", "brand", "size"]) own.set(key, formData.get(`${key}${i}`) ?? "");
    return readDetails(own);
  });
  const full = await closetFull(closet, pieces.length);
  if (full) return pieces.map(() => full);

  const wished = formData.get("wished") === "yes";
  const added: CutoutTarget[] = [];
  const results = await Promise.all(
    pieces.map(async (file, i): Promise<FormState> => {
      const known = details[i];
      if (!known || "error" in known) return known;
      const image = await openPhoto(file);
      if (!image) return { error: "This photo couldn't be read. Try a JPEG or PNG." };
      const refused = await refusePhoto(image, screenClothes);
      if (refused) return refused;
      added.push({ garmentId: await closet.addGarment({ ...known, wished }, image) });
      return null;
    }),
  );
  if (!wished) await cutOut(closet, added);
  return results;
}

/** Uploads come a few at a time, so one request stays small and can't ask for more than one sheet's worth. */
const severalPhotos = (formData: FormData) => formData.getAll("photo").slice(0, PER_SHEET);

async function closetFull(closet: Closet, adding = 1): Promise<FormState> {
  if ((await closet.garmentCount()) + adding <= env.maxGarments) return null;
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
    env.geminiApiKey && (await claimRead(env.readsPerDay))
      ? describeGarment(
          image,
          { name: known.name, brand: known.brand, shop: shopOf(url) },
          await closet.mostlyFor(),
        ).catch(() => null)
      : null,
  ]);
  if (refused) return refused;
  const category = seen?.category ?? guessCategory(known.name ?? "");
  if (!category) redirect(byHand);
  await closet.addGarment(
    {
      name: seen?.name ?? titleCase(known.name ?? "Untitled"),
      category,
      type: seen?.type ?? null,
      wornBy: seen?.wornBy ?? null,
      brand: seen?.brand ?? (known.brand && tidyBrand(known.brand)),
      colour: seen?.colour ?? (known.colour && titleCase(known.colour)),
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
  const { closet } = await requireSession();
  if (!env.geminiApiKey) return null;
  const hint = (key: string) => String(formData.get(key) ?? "").slice(0, 200) || null;
  return describe(formData.get("photo"), await closet.mostlyFor(), {
    name: hint("shop_name"),
    brand: hint("shop_brand"),
    shop: shopOf(String(formData.get("shop_url") ?? "")),
  });
}

/** The same for a few photos at once, in order. */
export async function describeSeveral(formData: FormData): Promise<(Details | null)[]> {
  const { closet } = await requireSession();
  const mostlyFor = await closet.mostlyFor();
  const photos = severalPhotos(formData);
  return env.geminiApiKey ? Promise.all(photos.map((photo) => describe(photo, mostlyFor))) : photos.map(() => null);
}

/** "theminimalcloset.in", which often says more about the brand than the page does. */
const shopOf = (url: string) => (URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, "") : null);

async function describe(file: FormDataEntryValue | null, mostlyFor: MostlyFor, hints?: Hints) {
  const image = await openPhoto(file);
  if (!image || !(await claimRead(env.readsPerDay))) return null;
  return describeGarment(image, hints, mostlyFor).catch((error) => {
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

const TIDY_AT_ONCE = 4;
export type Tidied = { error: string } | { renamed: { from: string; to: string }[]; left: number };

/**
 * Looks again at a few pieces added before there were types, and puts their words in order. Fills in what's
 * missing and neatens the rest. What someone chose themselves, like the category, isn't overruled.
 */
export async function tidySome(): Promise<Tidied> {
  const { closet } = await requireSession();
  if (!env.geminiApiKey) return { error: "This needs an AI key, and this copy of the app doesn't have one." };
  const [pieces, mostlyFor] = await Promise.all([closet.untidy(TIDY_AT_ONCE), closet.mostlyFor()]);
  const done = await Promise.all(
    pieces.map(async (g) => {
      if (!(await claimRead(env.readsPerDay))) return null;
      const hints = { name: g.name, brand: g.brand, shop: shopOf(g.sourceUrl ?? "") };
      try {
        const seen = await describeGarment(await closet.photo(g.photoId), hints, mostlyFor);
        const name = seen.name && (saysLittle(g.name) || g.name.split(/\s+/).length > 6) ? seen.name : titleCase(g.name);
        await closet.updateGarment(g.id, {
          name,
          category: g.category,
          type: seen.type && seen.category === g.category ? seen.type : OTHER,
          wornBy: g.wornBy ?? seen.wornBy,
          colour: g.colour ? titleCase(g.colour) : seen.colour,
          brand: g.brand ? respell(g.brand, seen.brand) : seen.brand,
          size: g.size ? tidySize(g.size) : seen.size,
          price: g.price,
          sourceUrl: g.sourceUrl,
        });
        return { from: g.name, to: name };
      } catch (error) {
        await report("Tidying clothes", error, closet.userId);
        return null;
      }
    }),
  );
  const tidied = done.filter((change) => change !== null);
  if (pieces.length && !tidied.length) return { error: "That didn't work just now. Try again in a minute." };
  refresh();
  return { renamed: tidied.filter((c) => c.from !== c.to), left: await closet.untidyCount() };
}

/** Checks a selfie and says what's worn in it. Nothing is saved. */
export async function openSelfie(formData: FormData): Promise<{ error: string } | { pieces: SelfiePiece[] }> {
  const { closet } = await requireSession();
  if (!env.geminiApiKey) return { error: "This needs an AI key, and this copy of the app doesn't have one." };
  const photo = await readPhoto(formData);
  if (!photo) return { error: "This photo couldn't be read. Try a JPEG or PNG." };
  if (!(await claimCheck(env.checksPerDay))) return { error: "We can't check any more photos today. Try again tomorrow." };
  const [owned, mostlyFor] = await Promise.all([closet.garments(), closet.mostlyFor()]);
  // What turned up in the selfies before this one counts as theirs too.
  const found = formData.getAll("found").slice(0, 60).map((name) => String(name).slice(0, 120));
  try {
    return await readSelfie(photo, [...found, ...owned.map((g) => g.name)], mostlyFor);
  } catch (error) {
    await report("Reading a selfie", error, closet.userId);
    return { error: "We couldn't check this photo just now. Try again in a minute." };
  }
}

/** Draws the chosen pieces and hangs them up. Takes half a minute, so it answers with a job to ask about. */
export async function takeFromSelfie(formData: FormData): Promise<{ error: string } | { job: string }> {
  const { closet } = await requireSession();
  if (!env.geminiApiKey) return { error: "This needs an AI key, and this copy of the app doesn't have one." };
  const photo = await readPhoto(formData);
  if (!photo) return { error: "This photo couldn't be read. Try a JPEG or PNG." };
  const pieces = chosenPieces(formData.get("pieces"));
  if (!pieces.length) return { error: "Choose at least one piece." };
  const full = await closetFull(closet, pieces.length);
  if (full) return full;
  // It was checked when it was opened, but that answer went through the browser, so it can't be trusted here.
  const refused = await refusePhoto(photo, screenSelfie);
  if (refused) return refused;

  const groups: SelfiePiece[][] = [];
  while (pieces.length) groups.push(pieces.splice(0, PER_SHEET));
  const paid: { group: SelfiePiece[]; cost: number }[] = [];
  for (const group of groups) {
    const cost = group.length === 1 ? 1 : 2;
    const limited = await claimPicture(closet, cost);
    if (limited && !paid.length) return { error: limited };
    if (limited) break;
    paid.push({ group, cost });
  }
  const job = startJob(closet.userId);
  after(async () => {
    const added: string[] = [];
    const missed: string[] = groups.slice(paid.length).flat().map((p) => p.name);
    await Promise.all(
      paid.map(async ({ group, cost }) => {
        const made = await hangFromPhoto(closet, photo, group);
        added.push(...made);
        missed.push(...group.map((p) => p.name).filter((name) => !made.includes(name)));
        if (!made.length) await closet.refundPicture(cost);
        else if (cost === 2 && made.length <= group.length / 2) await closet.refundPicture();
      }),
    ).catch((error) => report("Clothes from a selfie", error, closet.userId));
    finishJob(job, added, missed);
  });
  return { job };
}

/** Draws up to four things someone is wearing, and puts them in the closet. Returns the names of those that worked. */
async function hangFromPhoto(closet: Closet, photo: Buffer, group: SelfiePiece[]) {
  const drawn = await drawFromSelfie(photo, group).catch(async (error) => {
    await report("Clothes from a selfie", error, closet.userId);
    return [];
  });
  const made: string[] = [];
  for (const [i, { name, category, type, wornBy, colour }] of group.entries()) {
    if (!drawn[i]) continue;
    await closet.addDrawnGarment({ name, category, type, wornBy, colour }, drawn[i]);
    made.push(name);
  }
  return made;
}

export async function checkSelfie(job: string): Promise<SelfieJob | null> {
  const { closet } = await requireSession();
  const found = readJob(closet.userId, String(job));
  if (found?.state === "done") refresh();
  return found;
}

/** The list comes back from the browser, so every word of it is read afresh. */
function chosenPieces(json: FormDataEntryValue | null): SelfiePiece[] {
  let list: unknown;
  try {
    list = JSON.parse(String(json));
  } catch {
    return [];
  }
  return (Array.isArray(list) ? list : []).slice(0, 2 * PER_SHEET).flatMap((piece): SelfiePiece[] => {
    const { name, type, wornBy, colour } = (piece ?? {}) as Record<string, unknown>;
    const known = typeof type === "string" ? typeOf(type) : null;
    if (!known || typeof name !== "string" || !name.trim()) return [];
    return [
      {
        name: titleCase(name).slice(0, 120),
        category: known.category,
        type: known.id,
        wornBy: isWornBy(wornBy) ? wornBy : null,
        colour: typeof colour === "string" ? titleCase(colour).slice(0, 40) || null : null,
        have: false,
      },
    ];
  });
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
async function cutOut(closet: Closet, targets: CutoutTarget[], claim = claimPicture): Promise<FormState> {
  if (!env.geminiApiKey) return null;
  const started: CutoutJob[] = [];
  for (const target of targets) {
    const photoId = await closet.startCutout(target);
    if (photoId) started.push({ target, photoId });
  }
  // Free ones first, so they never count against anybody's pictures.
  const free = await Promise.all(started.map((job) => tryPlainCutout(closet, job)));
  const toDraw = started.filter((_, i) => !free[i]);

  const work: (() => Promise<void>)[] = [];
  let problem: FormState = null;
  for (const group of groupForSheets(toDraw)) {
    // A sheet costs one and a half pictures, so it counts as two.
    if (group.length > 1 && !(await claim(closet, 2))) {
      work.push(() => runSheet(closet, group));
      continue;
    }
    for (const job of group) {
      const limited = await claim(closet);
      if (!limited) work.push(() => runCutout(closet, job));
      else {
        await closet.cancelCutout(job.target, job.photoId);
        problem = { error: limited };
      }
    }
  }
  after(async () => {
    // A few at a time, so a full closet doesn't trip Google's rate limit.
    const next = async (): Promise<void> => {
      const run = work.shift();
      if (!run) return;
      await run();
      return next();
    };
    await Promise.all([next(), next(), next()]);
  });
  return problem;
}

const kindOf = ({ category, type, wornBy }: Kind): Kind => ({ category, type, wornBy });
type CutoutJob = { target: CutoutTarget; photoId: string };

/** True when a shop's plain backdrop could simply be taken away. */
async function tryPlainCutout(closet: Closet, { target, photoId }: CutoutJob) {
  if (target === "body") return false;
  try {
    const garment = await closet.garment(target.garmentId);
    const picture = garment && (await cutOutPlain(await closet.photo(photoId), kindOf(garment)));
    if (!picture) return false;
    await closet.finishCutout(target, photoId, picture);
    return true;
  } catch (error) {
    await report("Taking away a backdrop", error, closet.userId);
    return false;
  }
}

/** Fours, and a three if that's what is left. One or two are no cheaper together, so they go alone. */
function groupForSheets(jobs: CutoutJob[]) {
  const pieces = jobs.filter((job) => job.target !== "body");
  const groups = jobs.filter((job) => job.target === "body").map((job) => [job]);
  while (pieces.length >= PER_SHEET - 1) groups.push(pieces.splice(0, PER_SHEET));
  return [...groups, ...pieces.map((job) => [job])];
}

/** Several pieces in one picture. Any that didn't come out right are made again alone, at our expense. */
async function runSheet(closet: Closet, jobs: CutoutJob[]) {
  let failed = 0;
  const made = await makeSheet(closet, jobs).catch(async (error) => {
    await report("Cutting out four at once", error, closet.userId);
    return [];
  });
  for (const [i, job] of jobs.entries()) {
    const picture = made[i];
    if (picture) await closet.finishCutout(job.target, job.photoId, picture);
    else if (await claimPicture(closet, 1, true)) {
      await closet.failCutout(job.target, job.photoId);
      failed++;
    } else if (!(await makeCutout(closet, job))) failed++;
  }
  // They paid two pictures for up to four pieces, so half a picture for each one missing.
  await closet.refundPicture(failed === jobs.length ? 2 : Math.floor(failed / 2));
}

async function makeSheet(closet: Closet, jobs: CutoutJob[]) {
  const pieces = await Promise.all(
    jobs.map(async ({ target, photoId }) => {
      const garment = target === "body" ? null : await closet.garment(target.garmentId);
      if (!garment) throw new Error("A piece was removed in the meantime");
      return { photo: await closet.photo(photoId), ...kindOf(garment) };
    }),
  );
  const cells = await splitSheet(await cutOutSheet(pieces));
  if (!cells.length) throw new Error("The sheet couldn't be taken apart");
  return Promise.all(
    pieces.map(async ({ photo }, i) => {
      const cell = cells[i];
      return cell && (await isSameGarment(photo, cell).catch(() => false)) ? cell : null;
    }),
  );
}

async function runCutout(closet: Closet, job: CutoutJob) {
  if (!(await makeCutout(closet, job))) await closet.refundPicture();
}

/** One picture for one piece, or for the person. False when nothing came of it. */
async function makeCutout(closet: Closet, { target, photoId }: CutoutJob) {
  try {
    const photo = await closet.photo(photoId);
    const garment = target === "body" ? null : await closet.garment(target.garmentId);
    if (target !== "body" && !garment) return false; // Removed in the meantime.
    const picture = await trimCutout(await (garment ? cutOutGarment(photo, kindOf(garment)) : cutOutPerson(photo)));
    if (!picture) throw new Error("The background wasn't see-through");
    await closet.finishCutout(target, photoId, picture);
    return true;
  } catch (error) {
    await report("Cutting out", error, closet.userId);
    await closet.failCutout(target, photoId);
    return false;
  }
}

/** Notes what was worn on a day, or plans it for one that's still to come. */
export async function wear(garmentIds: string[], day: string, lookId: string | null): Promise<FormState> {
  const { closet } = await requireSession();
  const today = dayOf(new Date());
  if (!isDay(day) || Math.abs(daysBetween(today, day)) > 370) return { error: "That day is too far away." };
  const ids = garmentIds.filter(isUuid).slice(0, 12);
  if (!(await closet.wear(ids, day, lookId && isUuid(lookId) ? lookId : null))) return { error: "That day is full, or a piece has left your closet." };
  refresh();
  return null;
}

/** A week of plans at once. Keeps every day that fits, and says so when one didn't. */
export async function planDays(plans: { day: string; ids: string[] }[]): Promise<FormState> {
  const { closet } = await requireSession();
  const today = dayOf(new Date());
  let missed = false;
  for (const { day, ids } of (Array.isArray(plans) ? plans : []).slice(0, 7)) {
    const near = isDay(day) && Math.abs(daysBetween(today, day)) <= 8;
    if (!near || !(await closet.wear(ids.filter(isUuid).slice(0, 12), day, null))) missed = true;
  }
  refresh();
  return missed ? { error: "Something in your closet has changed since. The rest is in your diary, so plan the days that are left." } : null;
}

export async function unwear(entryId: string) {
  const { closet } = await requireSession();
  if (isUuid(entryId)) await closet.unwear(entryId);
  refresh();
}

type PartInput = { id?: string; name: string; occasion: string; day: string | null };
type Plan = { title: string; parts: { id?: string; name: string; occasion: Occasion; day: string | null }[] };
function readPlan(name: string, parts: PartInput[]): Plan | { error: string } {
  const clean = (text: unknown, max: number) => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const title = clean(name, 60);
  if (!title) return { error: "Give it a name first." };
  const read = (Array.isArray(parts) ? parts : []).slice(0, MOST_PARTS).map((part) => ({
    id: isUuid(String(part.id)) ? part.id : undefined,
    name: clean(part.name, 40),
    occasion: isOccasion(part.occasion) ? part.occasion : ("party" as const),
    day: isDay(part.day) ? part.day : null,
  }));
  if (!read.length) return { error: "Add at least one part, like the dinner or the ceremony." };
  // Said, not skipped: skipping one that exists would throw out what people picked for it.
  if (read.some((part) => !part.name)) return { error: "One of the parts has no name yet." };
  return { title, parts: read };
}

export async function startEvent(name: string, parts: PartInput[], friendIds: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  const plan = readPlan(name, parts);
  if ("error" in plan) return plan;
  const id = await closet.startEvent(plan.title, plan.parts, friendIds.map(String).filter(isUuid));
  if (!id) return { error: `That didn't work. A room holds up to ${MOST_GUESTS + 1} people, all of whom you share closets with.` };
  redirect(`/events/${id}`);
}

/** Only for whoever started it. A part left out goes, along with what people picked for it. */
export async function changeEvent(id: string, name: string, parts: PartInput[]): Promise<FormState> {
  const { closet } = await requireSession();
  const plan = readPlan(name, parts);
  if ("error" in plan) return plan;
  if (!isUuid(id) || !(await closet.changeEvent(id, plan.title, plan.parts))) return { error: "Only the person who started this can change it." };
  redirect(`/events/${id}`);
}

export async function joinEvent(id: string) {
  const { closet } = await requireSession();
  if (isUuid(id)) await closet.joinEvent(id);
  refresh();
}

export async function leaveEvent(id: string) {
  const { closet } = await requireSession();
  if (isUuid(id)) await closet.leaveEvent(id);
  redirect("/events");
}

export async function askToEvent(id: string, friendId: string) {
  const { closet } = await requireSession();
  if (isUuid(id) && isUuid(friendId)) await closet.askToEvent(id, friendId);
  refresh();
}

/** Picks an outfit for one part of an event, or clears it when the list is empty. */
export async function wearToEvent(partId: string, garmentIds: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  const { garments } = await closet.outfit(garmentIds.filter(isUuid).slice(0, 12));
  const problem = garments.length ? outfitProblem(garments.map((g) => g.category)) : null;
  if (problem) return { error: problem };
  if (!isUuid(partId) || !(await closet.setEventOutfit(partId, garments.map((g) => g.id)))) return { error: "This room has closed, or a piece has left your closet." };
  refresh();
  return null;
}

/** Styles a friend's piece with your own clothes, before asking for it. */
export async function tryFriendsPiece(friendId: string, garmentId: string): Promise<FormState> {
  const { closet } = await requireSession();
  const tried = isUuid(friendId) && isUuid(garmentId) ? await closet.tryPiece(friendId, garmentId) : null;
  if (!tried) return { error: "That piece has just left their closet." };
  redirect(`/?try=${tried.copyId}`);
}

export async function askToBorrow(friendId: string, garmentId: string, until: string | null): Promise<FormState> {
  const { closet } = await requireSession();
  const asked =
    isUuid(friendId) && isUuid(garmentId) && (await closet.askToBorrow(friendId, garmentId, isDay(until) ? until : null));
  refresh();
  return asked ? null : { error: "That piece has just left their closet." };
}

export async function lend(loanId: string): Promise<FormState> {
  const { closet } = await requireSession();
  const lent = isUuid(loanId) && (await closet.lend(loanId));
  refresh();
  return lent ? null : { error: "Someone else has it, or they've changed their mind." };
}

/** "Not this time", "never mind" and "it's back" all end it. */
export async function endLoan(loanId: string) {
  const { closet } = await requireSession();
  if (isUuid(loanId)) await closet.endLoan(loanId);
  refresh();
}

/** Saves measurements, or forgets them when all are left empty. */
export async function saveMeasured(next: Measured): Promise<FormState> {
  const { closet } = await requireSession();
  const keys = Object.keys(NO_BODY) as (keyof Body)[];
  const body = Object.fromEntries(keys.map((key) => [key, typeof next[key] === "number" ? Math.round(next[key] * 10) / 10 : null])) as Body;
  const odd = keys.find((key) => body[key] !== null && !plausible(key, body[key]));
  if (odd) return { error: `That ${odd === "foot" ? "foot length" : odd} doesn't look right. Check it, and whether it's centimetres or inches.` };
  if (!["men", "women"].includes(next.section) || !["fitted", "regular", "loose"].includes(next.fit)) return { error: "Choose a section and a fit." };
  await closet.setMeasured(keys.some((key) => body[key] !== null) ? { ...body, section: next.section, fit: next.fit } : null);
  refresh();
  return null;
}

/** The page says what the photo is used for, so what they agreed to is what it said when they opened it. */
/** Sends them to Razorpay's page to pay for a pack. */
export async function buyPack(packId: string): Promise<FormState> {
  const { userId, isAdmin } = await requireSession();
  const pack = packOf(packId);
  if (!pack || !canBuyPacks(isAdmin)) return { error: "That pack isn't on sale." };
  let url: string | null;
  try {
    url = await startPurchase(userId, pack);
  } catch (error) {
    await report("Packs", error, userId);
    return { error: "The payment page didn't open. You haven't been charged. Try again in a minute." };
  }
  if (!url) return { error: "You've opened a lot of payment pages. Try again in an hour." };
  redirect(url);
}

const saidYesToOpenai = (formData: FormData) => formData.get("openai") === "on";

/** Lets OpenAI make their looks, or stops it. Gemini makes them otherwise. */
export async function allowOpenai(allowed: boolean) {
  const { closet } = await requireSession();
  await closet.allowOpenai(allowed === true);
  refresh();
}

export async function saveBodyPhoto(_: FormState, formData: FormData): Promise<FormState> {
  if (formData.get("consent") !== "on") return { error: "Tick the box to agree before saving your photo." };
  const image = await readPhoto(formData);
  if (!image) return { error: "That photo couldn't be read. Try a JPEG or PNG." };
  const { closet } = await requireSession();
  const refused = await refusePhoto(image, screenPerson);
  if (refused) return refused;
  await closet.setBodyPhoto(image, saidYesToOpenai(formData));
  await cutOut(closet, ["body"]);
  redirect("/");
}

/**
 * The first photo from someone new. It cuts them out, and hangs up what they're wearing in it, so there's something
 * in their closet before they've photographed a single piece.
 */
export async function startWithPhoto(_: FormState, formData: FormData): Promise<FormState> {
  if (formData.get("consent") !== "on") return { error: "Tick the box to agree before using your photo." };
  const image = await readPhoto(formData);
  if (!image) return { error: "That photo couldn't be read. Try a JPEG or PNG." };
  const { closet } = await requireSession();
  const refused = await refusePhoto(image, screenPerson);
  if (refused) return refused;
  const [before, owned] = await Promise.all([closet.body(), closet.garments()]);
  const isNew = !before && !owned.length;
  await closet.setBodyPhoto(image, saidYesToOpenai(formData));
  await cutOut(closet, ["body"], isNew ? claimFirst : claimPicture);
  if (isNew && env.geminiApiKey) {
    const job = startJob(closet.userId);
    after(async () => {
      const added = await hangWhatTheyWore(closet, image).catch(async (error) => {
        await report("Clothes from a first photo", error, closet.userId);
        return [];
      });
      finishJob(job, added, []);
    });
  }
  redirect("/start");
}

async function hangWhatTheyWore(closet: Closet, photo: Buffer) {
  if (!(await claimCheck(env.checksPerDay))) return [];
  const read = await readSelfie(photo, [], null);
  if ("error" in read) return [];
  const group = read.pieces.slice(0, PER_SHEET);
  if (await claimFirst(closet, group.length === 1 ? 1 : 2)) return [];
  return hangFromPhoto(closet, photo, group);
}

/** Dresses someone in one of our outfits, before they have any here. The first is on us. */
export async function tryOurs(outfitId: string): Promise<FormState> {
  const { closet } = await requireSession();
  const outfit = firstOutfit(outfitId);
  if (!outfit) return { error: "Pick one of the outfits first." };
  const { bodyPhotoId, openaiAllowed } = await closet.outfit([]);
  if (!bodyPhotoId) return { error: "Add a photo of yourself first." };
  const isFirst = !(await closet.hasTriedOurs());
  const image = await readFile(join(/* turbopackIgnore: true */ process.cwd(), "public", outfitPicture(outfit.id)));
  const started = await startRenderOf(closet, bodyPhotoId, { sample: outfit.id, ids: [] }, isFirst ? claimFirst : claimPicture, (renderId, provider) =>
    runRender({ closet, provider, renderId, bodyPhotoId, openaiAllowed, garments: [{ category: outfit.category, type: outfit.type, wornBy: outfit.for, name: outfit.name, words: outfit.words, image }] }),
  );
  if ("error" in started) return started;
  redirect("/start");
}

/** Keeps an outfit the engine picked. Its words are worked out again here, not taken from the browser. */
export async function savePick(garmentIds: string[], occasion: Occasion, weather: Weather): Promise<FormState> {
  const { closet } = await requireSession();
  if (!isOccasion(occasion) || !isWeather(weather)) return { error: "Choose an occasion first." };
  const pieces = (await closet.styleCloset()).filter((p) => garmentIds.includes(p.id));
  if (!pieces.length) return { error: "Those clothes aren't in your closet any more." };
  const { title, why } = scoreOutfit(pieces.map(style), { occasion, weather });
  await closet.savePick({ occasion, weather, note: "" }, { name: title, why, garmentIds: pieces.map((p) => p.id) });
  refresh();
  return null;
}

/** Settles what's coming on a trip: the looks they kept, and anything else to bring. */
export async function packSuitcase(looks: string[][], extras: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  const ids = (list: unknown) => (Array.isArray(list) ? list.map(String).filter(isUuid) : []);
  const kept = (Array.isArray(looks) ? looks : []).slice(0, 30).map((look) => ids(look).slice(0, 12)).filter((look) => look.length);
  if (!(await closet.packSuitcase(kept, ids(extras).slice(0, 100)))) return { error: "Something in there has left your closet. Go back a step and look again." };
  refresh();
  return null;
}

export async function tickPacked(garmentId: string, inside: boolean) {
  const { closet } = await requireSession();
  if (isUuid(garmentId)) await closet.tickPacked(garmentId, Boolean(inside));
  refresh();
}

export async function emptySuitcase() {
  const { closet } = await requireSession();
  await closet.emptySuitcase();
  refresh();
}

/** "Not for me" on a suggestion. Gives back an id, to undo it with. */
export async function turnDown(garmentIds: string[]): Promise<string | null> {
  const { closet } = await requireSession();
  const id = await closet.turnDown(garmentIds.map(String).filter(isUuid).slice(0, 12));
  refresh();
  return id;
}

export async function takeBackNo(id: string) {
  const { closet } = await requireSession();
  if (isUuid(id)) await closet.takeBackNo(id);
  refresh();
}

export async function favouriteLook(id: string, favourite: boolean) {
  const { closet } = await requireSession();
  if (isUuid(id)) await closet.favouriteLook(id, favourite === true);
  refresh();
}

export async function deleteLook(id: string): Promise<FormState> {
  const { closet } = await requireSession();
  if (isUuid(id) && !(await closet.deleteLook(id))) return { error: "It's still being made. Try again in a minute." };
  redirect("/looks");
}

/** Starts a try-on, or opens the existing one if this exact look was already made. */
export async function createLook(garmentIds: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  const started = await startLook(closet, garmentIds);
  if ("error" in started) return started;
  redirect(`/looks/${started.lookId}`);
}

/** Tries on everything a pile of pieces makes, and shows the results next to each other. */
export async function tryOutfits(garmentIds: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  const { garments } = await closet.outfit(garmentIds.filter(isUuid).slice(0, 30));
  const outfits = outfitsFrom(garments);
  if (outfits.length > MOST_AT_ONCE) return { error: `That makes ${outfits.length} looks. Pick fewer: ${MOST_AT_ONCE} at once is the most.` };
  const lookIds: string[] = [];
  let problem: string | null = null;
  // One after another, so a limit stops the rest and never lets one too many through.
  for (const outfit of outfits) {
    const started = await startLook(closet, outfit);
    if ("error" in started) {
      problem = started.error;
      break;
    }
    lookIds.push(started.lookId);
  }
  if (!lookIds.length) return { error: problem ?? "Pick at least one thing to wear." };
  if (outfits.length === 1) redirect(`/looks/${lookIds[0]}`);
  redirect(`/looks/compare?${new URLSearchParams({ ids: lookIds.join(), ...(problem && { missed: String(outfits.length - lookIds.length) }) })}`);
}

/** A link where friends can vote on a few looks, no account needed. */
export async function askFriends(lookIds: string[]): Promise<{ error: string } | { link: string }> {
  const { closet } = await requireSession();
  const token = await closet.startPoll(lookIds.filter(isUuid));
  if (!token) return { error: "You need at least two finished looks, without a friend's piece they haven't lent you." };
  refresh();
  return { link: new URL(`/v/${token}`, env.appUrl).href };
}

export async function stopAsking(token: string) {
  const { closet } = await requireSession();
  await closet.stopPoll(String(token));
  refresh();
}

const VOTER = "voter";

/** Anyone with the link can vote. A random number in a cookie keeps it to one each, and lets them change it. */
export async function vote(token: string, lookId: string, name: string): Promise<FormState> {
  const poll = await openPoll(String(token));
  if (!poll || !isUuid(lookId)) return { error: "This vote is over." };
  const jar = await cookies();
  const known = jar.get(VOTER)?.value;
  const voter = known && isUuid(known) ? known : randomUUID();
  const said = String(name).replace(/\s+/g, " ").trim().slice(0, 30) || null;
  if (!(await poll.vote(voter, lookId, said))) return { error: "This vote is over." };
  jar.set(VOTER, voter, { httpOnly: true, sameSite: "lax", secure: env.appUrl.startsWith("https"), path: "/v", maxAge: 7 * 24 * 60 * 60 });
  refresh();
  return null;
}

/** Starts a try-on without leaving the page: for wishes and outfit ideas. */
export async function tryHere(garmentIds: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  const started = await startLook(closet, garmentIds);
  refresh();
  return "error" in started ? started : null;
}

async function startLook(closet: Closet, garmentIds: string[]): Promise<{ error: string } | { lookId: string }> {
  const { bodyPhotoId, openaiAllowed, garments } = await closet.outfit(garmentIds.slice(0, 10));
  if (!bodyPhotoId) return { error: "Add a photo of yourself first." };
  const problem = outfitProblem(garments.map((g) => g.category));
  if (problem) return { error: problem };

  const ids = garments.map((g) => g.id);
  return startRenderOf(closet, bodyPhotoId, { sample: null, ids }, claimPicture, (renderId, provider) =>
    runRender({ closet, provider, renderId, bodyPhotoId, openaiAllowed, garments }),
  );
}

type Wearing = { sample: string | null; ids: string[] };

/** Finds the look if it has been made before. Otherwise it's paid for and started, once, however often it's tapped. */
async function startRenderOf(
  closet: Closet,
  bodyPhotoId: string,
  { sample, ids }: Wearing,
  claim: typeof claimPicture,
  run: (renderId: string, provider: TryOnProvider) => Promise<void>,
): Promise<{ error: string } | { lookId: string }> {
  const provider = tryOnProvider();
  const cacheKey = createHash("sha256")
    .update(JSON.stringify([provider.id, bodyPhotoId, sample ?? [...ids].sort()]))
    .digest("hex");

  const existing = await closet.findRender(cacheKey);
  if (existing && !existing.retryable) return { lookId: existing.id };
  if (existing && existing.attempts >= MAX_ATTEMPTS) {
    return { error: "This look has failed three times. Try different clothes or a new photo of yourself." };
  }
  const limited = await limitReached(closet, provider, claim);
  if (limited) return { error: limited };

  let renderId: string;
  if (existing) {
    renderId = existing.id;
    if (!(await closet.retryRender(existing.id, existing.attempts))) {
      await closet.refundPicture(); // A double tap got here first.
      return { lookId: renderId };
    }
  } else {
    const started = await closet.startRender(cacheKey, provider.id, ids, sample);
    if (!started) {
      await closet.refundPicture(); // A double tap got here first.
      const theirs = await closet.findRender(cacheKey);
      return theirs ? { lookId: theirs.id } : { error: "That didn't start. Try again." };
    }
    renderId = started;
  }

  after(() => run(renderId, provider));
  return { lookId: renderId };
}

/** Four more views of a finished look in one picture: from all round, or in other poses. */
export async function makeViews(lookId: string, kind: ViewKind): Promise<FormState> {
  const { closet } = await requireSession();
  if (!isUuid(lookId) || !isViewKind(kind)) return { error: "That look isn't here any more." };
  if (!env.geminiApiKey) return { error: "This needs an AI key, and this copy of the app doesn't have one." };
  const photoId = await closet.startViews(lookId, kind);
  if (photoId) {
    const limited = await claimPicture(closet);
    if (limited) {
      await closet.cancelViews(lookId, kind);
      return { error: limited };
    }
    const looks = kind === "poses" ? await closet.looks() : [];
    const has = looks.find((look) => look.id === lookId)?.stances[0]?.pose;
    const poses = posesToDraw(lookId, has ? [has] : [], [...spreadPoses(looks).shown.values()].map((stance) => stance.pose));
    after(async () => {
      if (!(await runViews(closet, lookId, kind, photoId, poses))) await closet.refundPicture();
    });
  }
  refresh();
  return null;
}

async function runViews(closet: Closet, lookId: string, kind: ViewKind, photoId: string, poses: PoseId[]) {
  try {
    const [look, { openaiAllowed }] = await Promise.all([closet.photo(photoId, "cutout"), closet.outfit([])]);
    const pictures = await drawViews(kind, look, poses, openaiAllowed);
    await closet.finishViews(lookId, kind, pictures, kind === "poses" ? poses : null);
    return true;
  } catch (error) {
    await report("Making views", error, closet.userId);
    await closet.failViews(lookId, kind);
    return false;
  }
}

/** The app's own pictures stop here, so that there are always some left for people's try-ons. */
const OUR_SHARE = 0.8;
const ourLimits = () => ({ perDay: env.rendersTotalPerDay * OUR_SHARE, ever: env.rendersEver * OUR_SHARE, perPerson: null });

/**
 * Draws looks in other poses where two on the Looks page would stand alike. The page calls this by itself, so it works
 * out what's needed on its own, does each look once, and stays within a few a day. Nobody pays for it with their pictures.
 */
export async function drawNewPoses() {
  const { closet } = await requireSession();
  if (!env.geminiApiKey) return;
  const room = env.posesPerDay - (await closet.posedOnUs(startOfDay()));
  if (room <= 0) return;
  const { draw } = spreadPoses(await closet.looks());
  let started = 0;
  for (const { lookId, poses } of draw.slice(0, room)) {
    const photoId = await closet.startViews(lookId, "poses", true);
    if (!photoId) continue; // Another tab got here first.
    const limited = await closet.claimPicture(ourLimits(), 1, true);
    if (limited) {
      await closet.cancelViews(lookId, "poses");
      break;
    }
    after(() => runViews(closet, lookId, "poses", photoId, poses));
    started++;
  }
  if (started) refresh();
}

async function limitReached(closet: Closet, provider: TryOnProvider, claim: typeof claimPicture) {
  const perDay = env.tryOnsPerDay((await requireSession()).isAdmin, boughtLeft(await closet.pictures()) > 0);
  if ((await closet.rendersSince(startOfDay())) >= perDay) return `You've used all ${perDay} of today's try-ons. Come back tomorrow.`;
  if (provider.id === "sample") return null; // Free, so there's no budget to protect.
  return claim(closet);
}

/**
 * Pays for a new person's first few pictures out of our own share, so they don't start with fewer. Once that share is
 * gone they count as theirs, like any other.
 */
async function claimFirst(closet: Closet, n = 1) {
  const ours = await closet.claimPicture(ourLimits(), n, true);
  return ours ? claimPicture(closet, n) : null;
}

/** Pays for AI pictures out of the budget, or says why it can't. */
async function claimPicture(closet: Closet, n = 1, onUs = false) {
  const { rendersTotalPerDay: perDay, rendersEver: ever, picturesPerPerson: perPerson } = env;
  const limit = await closet.claimPicture({ perDay, ever, perPerson }, n, onUs);
  if (!limit) return null;
  const more = canBuyPacks((await requireSession()).isAdmin) ? " You can get more on the You tab." : "";
  if (limit === "person") return `You've used all your AI pictures. Your closet and saved looks still work.${more}`;
  if (limit === "ever") return `Flamingle has given away all its free pictures for now. Your closet still works.${more}`;
  return `Flamingle has given away all its free pictures for today. Come back tomorrow.${more}`;
}

type RenderJob = {
  closet: Closet;
  provider: TryOnProvider;
  renderId: string;
  bodyPhotoId: string;
  openaiAllowed: boolean;
  /** With the id of the photo to use, or the picture itself when it's one of ours. */
  garments: (Kind & { name: string; words?: string } & ({ photoId: string } | { image: Buffer }))[];
};

// Runs in the same process after the response is sent. Good enough for early use: a crash shows up as a
// failed look the person can retry. Move this into a job queue once there is real traffic.
async function runRender({ closet, provider, renderId, bodyPhotoId, openaiAllowed, garments }: RenderJob) {
  try {
    const pose = await closet.markRunning(renderId);
    const [person, ...images] = await Promise.all(
      [closet.photo(bodyPhotoId), ...garments.map((g) => ("image" in g ? g.image : closet.photo(g.photoId)))],
    );
    const result = await provider.tryOn({
      person,
      garments: garments.map((g, i) => ({ image: images[i], ...kindOf(g), name: g.name, words: g.words })),
      pose: POSES.find((p) => p.id === pose)?.how ?? null,
      openaiAllowed,
    });
    const cutout = await trimCutout(result);
    await closet.finishRender(renderId, cutout ?? (await normaliseImage(result)), Boolean(cutout));
  } catch (error) {
    await report("Making a look", error, closet.userId);
    await closet.failRender(renderId, "The try-on didn't work this time.");
    if (provider.id !== "sample") await closet.refundPicture();
  }
}

/** Puts together outfits for an occasion from what they own. */
export async function askForIdeas({ occasion, weather, note }: Ask): Promise<FormState> {
  if (!isOccasion(occasion) || !isWeather(weather)) return { error: "Choose an occasion first." };
  const ask: Ask = { occasion, weather, note: String(note ?? "").trim().slice(0, 140) };
  const { closet } = await requireSession();
  if (!env.geminiApiKey) return { error: "Ideas need an AI key, and this copy of the app doesn't have one." };
  const [hanging, wearable] = await Promise.all([closet.garments(), closet.styleCloset()]);
  // Not what they've lent to someone.
  const owned = hanging.filter((g) => wearable.some((w) => w.id === g.id));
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
    await report("Outfit ideas", error, closet.userId);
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
  if (!token) return { error: "This look can't have a link yet." };
  refresh();
  return { link: new URL(`/s/${token}`, env.appUrl).href };
}

export async function stopSharingLook(id: string) {
  const { closet } = await requireSession();
  if (isUuid(id)) await closet.stopSharingLook(id);
  refresh();
}

/** Makes a one-time link that joins two closets once the other person agrees. */
const isFriendKind = (kind: unknown): kind is FriendKind => ["partner", "bestie", "friend"].includes(kind as string);

export async function setFriendKind(friendId: string, kind: FriendKind) {
  const { closet } = await requireSession();
  if (isUuid(friendId) && isFriendKind(kind)) await closet.setFriendKind(friendId, kind);
  refresh();
}

export async function setAudience(lookId: string, audience: Audience) {
  const { closet } = await requireSession();
  if (isUuid(lookId) && ["me", "besties", "friends"].includes(audience)) await closet.setAudience(lookId, audience);
  refresh();
}

export async function loveLook(lookId: string, loved: boolean) {
  const { closet } = await requireSession();
  if (isUuid(lookId)) await closet.loveLook(lookId, loved === true);
  refresh();
}

export async function startTogether(_: FormState, formData: FormData): Promise<FormState> {
  const { closet } = await requireSession();
  const occasion = formData.get("occasion");
  const friends = formData.getAll("friend").map(String).filter(isUuid);
  if (!isOccasion(occasion)) return { error: "Choose the occasion." };
  if (!friends.length) return { error: "Choose who's in it with you." };
  const id = await closet.startTogether(occasion, friends);
  if (!id) return { error: "That didn't work. It's you and up to two people you share closets with." };
  redirect(`/together/${id}`);
}

/** Says yes to being in the picture, in these clothes. */
export async function joinTogether(id: string, garmentIds: string[]): Promise<FormState> {
  const { closet } = await requireSession();
  if (!isUuid(id)) return { error: "This one has ended." };
  const { bodyPhotoId, garments } = await closet.outfit(garmentIds.filter(isUuid).slice(0, 10));
  if (!bodyPhotoId) return { error: "Add a photo of yourself first." };
  const problem = outfitProblem(garments.map((g) => g.category));
  if (problem) return { error: problem };
  if (!(await closet.joinTogether(id, garments.map((g) => g.id)))) return { error: "This one has ended." };
  refresh();
  return null;
}

export async function leaveTogether(id: string) {
  const { closet } = await requireSession();
  if (isUuid(id)) await closet.leaveTogether(id);
  redirect("/together");
}

/** The person who started it pays, and only once everyone has said yes. */
export async function makeTogether(id: string): Promise<FormState> {
  const { closet } = await requireSession();
  if (!env.geminiApiKey) return { error: "This needs an AI key, and this copy of the app doesn't have one." };
  const [look] = isUuid(id) ? await closet.togethers(id) : [];
  if (!look || !isOccasion(look.occasion)) return { error: "This one has ended." };
  const { occasion } = look;
  let people: Awaited<ReturnType<Closet["startTogetherPicture"]>>;
  try {
    people = await closet.startTogetherPicture(id);
  } catch (error) {
    await report("Group look", error, closet.userId);
    await closet.cancelTogether(id);
    return { error: "Someone's photo or clothes have changed. Ask everyone to pick their outfit again." };
  }
  if (people) {
    const limited = await claimPicture(closet);
    if (limited) {
      await closet.cancelTogether(id);
      return { error: limited };
    }
    const dressed = people;
    after(async () => {
      try {
        await closet.finishTogether(id, await drawTogether(occasion, dressed));
      } catch (error) {
        await report("Group look", error, closet.userId);
        await closet.failTogether(id);
        await closet.refundPicture();
      }
    });
  }
  refresh();
  return null;
}

export async function inviteFriend(kind: FriendKind): Promise<{ error: string } | { link: string }> {
  if (!isFriendKind(kind)) return { error: "Choose who they are." };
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

"use server";

import { createHash, randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { currentSession, requireSession, signInAsGuest } from "@/lib/auth";
import { isCategory, type Category } from "@/lib/categories";
import { isStale } from "@/lib/data";
import { env } from "@/lib/env";
import { normaliseImage } from "@/lib/images";
import { readProductPage } from "@/lib/import/product-page";
import { parsePublicUrl, safeFetch } from "@/lib/import/safe-fetch";
import { nextPath } from "@/lib/next-path";
import { outfitProblem } from "@/lib/outfit";
import { adminClient, BUCKET, type UserClient } from "@/lib/supabase/server";
import { tryOnProvider } from "@/lib/tryon";
import type { TryOnProvider } from "@/lib/tryon/types";

export type FormState = { error: string } | null;

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_PAGE_BYTES = 5 * 1024 * 1024;
const MAX_ATTEMPTS = 3;

/** A mock for now. Replace signInAsGuest with the real Google flow. */
export async function signInWithGoogle(formData: FormData) {
  await signInAsGuest();
  redirect(nextPath(formData.get("next")));
}

async function readPhoto(formData: FormData) {
  const file = formData.get("photo");
  if (!(file instanceof File) || !file.size) return null;
  return normaliseImage(Buffer.from(await file.arrayBuffer())).catch(() => null);
}

async function saveGarment(image: Buffer, garment: { name: string; category: Category; source_url?: string }) {
  const { supabase, userId } = await requireSession();
  const path = `${userId}/garments/${randomUUID()}.jpg`;
  const upload = await supabase.storage.from(BUCKET).upload(path, image, { contentType: "image/jpeg" });
  if (upload.error) throw upload.error;
  const { error } = await supabase.from("garments").insert({ ...garment, user_id: userId, image_path: path });
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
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
  await saveGarment(image, {
    name: name || "Untitled",
    category,
    source_url: link ? parsePublicUrl(link).href : undefined,
  });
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
  const session = await currentSession();
  if (!session) return;
  const { data, error } = await session.supabase
    .from("garments")
    .delete()
    .eq("id", id)
    .select("image_path")
    .maybeSingle();
  if (error) throw error;
  if (data) await session.supabase.storage.from(BUCKET).remove([data.image_path]);
  refresh();
}

export async function saveBodyPhoto(_: FormState, formData: FormData): Promise<FormState> {
  if (formData.get("consent") !== "on") return { error: "Tick the box to agree before saving your photo." };
  const image = await readPhoto(formData);
  if (!image) return { error: "That photo couldn't be read. Try a JPEG or PNG." };

  const { supabase, userId } = await requireSession();
  const files = supabase.storage.from(BUCKET);
  const { data: previous } = await supabase.from("body_photos").select("image_path").maybeSingle();
  const path = `${userId}/body/${randomUUID()}.jpg`;
  const upload = await files.upload(path, image, { contentType: "image/jpeg" });
  if (upload.error) throw upload.error;
  const { error } = await supabase
    .from("body_photos")
    .upsert({ user_id: userId, image_path: path, consented_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) {
    await files.remove([path]);
    throw error;
  }
  if (previous) await files.remove([previous.image_path]);
  redirect("/");
}

/** Starts a try-on, or opens the existing one if this exact look was already made. */
export async function createLook(garmentIds: string[]): Promise<FormState> {
  const session = await currentSession();
  if (!session) return { error: "Add some clothes first." };
  const { supabase, userId } = session;

  const [body, clothes] = await Promise.all([
    supabase.from("body_photos").select("image_path").maybeSingle(),
    supabase.from("garments").select("id, name, category, image_path").in("id", garmentIds.slice(0, 10)),
  ]);
  if (body.error) throw body.error;
  if (clothes.error) throw clothes.error;
  if (!body.data) return { error: "Add a photo of yourself first." };
  const garments = clothes.data;
  const problem = outfitProblem(garments.map((g) => g.category));
  if (problem) return { error: problem };

  const provider = tryOnProvider();
  const cacheKey = createHash("sha256")
    .update(JSON.stringify([provider.id, body.data.image_path, garments.map((g) => g.id).sort()]))
    .digest("hex");

  const { data: existing, error: lookupError } = await supabase
    .from("renders")
    .select("id, status, started_at, attempts")
    .eq("cache_key", cacheKey)
    .maybeSingle();
  if (lookupError) throw lookupError;
  const retrying = existing && (existing.status === "failed" || isStale(existing));
  if (existing && !retrying) redirect(`/looks/${existing.id}`);
  if (existing && existing.attempts >= MAX_ATTEMPTS) {
    return { error: "This look has failed three times. Try different clothes or a new photo of yourself." };
  }

  const admin = adminClient();
  const limited = await dailyLimitReached(admin, userId);
  if (limited) return { error: limited };

  let renderId: string;
  if (existing) {
    // Matching on attempts means two quick taps can't both start a paid retry.
    const { data, error } = await admin
      .from("renders")
      .update({ status: "queued", error: null, attempts: existing.attempts + 1, started_at: new Date().toISOString() })
      .eq("id", existing.id)
      .eq("attempts", existing.attempts)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) redirect(`/looks/${existing.id}`);
    renderId = data.id;
  } else {
    const { data, error } = await admin
      .from("renders")
      .insert({ user_id: userId, cache_key: cacheKey, provider: provider.id })
      .select("id")
      .single();
    if (error?.code === "23505") redirect("/looks"); // A double tap got here first.
    if (error) throw error;
    renderId = data.id;
    const link = await admin
      .from("render_garments")
      .insert(garments.map((g) => ({ render_id: renderId, garment_id: g.id })));
    if (link.error) throw link.error;
  }

  const bodyPath = body.data.image_path;
  after(() => runRender({ supabase, admin, provider, renderId, userId, bodyPath, garments }));
  redirect(`/looks/${renderId}`);
}

async function dailyLimitReached(admin: ReturnType<typeof adminClient>, userId: string) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const today = () =>
    admin.from("renders").select("id", { count: "exact", head: true }).gte("started_at", since.toISOString());
  const [mine, everyone] = await Promise.all([today().eq("user_id", userId), today()]);
  if (mine.error) throw mine.error;
  if (everyone.error) throw everyone.error;
  if ((mine.count ?? 0) >= env.rendersPerUserPerDay) return "You've used all of today's try-ons. Come back tomorrow.";
  if ((everyone.count ?? 0) >= env.rendersTotalPerDay) return "Try-ons are full for today. Come back tomorrow.";
  return null;
}

type RenderJob = {
  supabase: UserClient;
  admin: ReturnType<typeof adminClient>;
  provider: TryOnProvider;
  renderId: string;
  userId: string;
  bodyPath: string;
  garments: { name: string; category: Category; image_path: string }[];
};

// Runs in the same process after the response is sent. Good enough for early use: a crash shows up as a
// failed look the person can retry. Move this into a job queue once there is real traffic.
async function runRender({ supabase, admin, provider, renderId, userId, bodyPath, garments }: RenderJob) {
  // Read with the person's own access, so a crafted path can never reach someone else's photo.
  const download = async (path: string) => {
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error) throw error;
    return Buffer.from(await data.arrayBuffer());
  };
  try {
    await admin.from("renders").update({ status: "running" }).eq("id", renderId);
    const [person, ...images] = await Promise.all([bodyPath, ...garments.map((g) => g.image_path)].map(download));
    const result = await provider.tryOn({
      person,
      garments: garments.map((g, i) => ({ image: images[i], category: g.category, name: g.name })),
    });
    const path = `${userId}/renders/${renderId}.jpg`;
    const files = admin.storage.from(BUCKET);
    const upload = await files.upload(path, await normaliseImage(result), { contentType: "image/jpeg", upsert: true });
    if (upload.error) throw upload.error;
    const { data, error } = await admin
      .from("renders")
      .update({ status: "done", image_path: path })
      .eq("id", renderId)
      .select("id");
    if (error) throw error;
    // The person deleted their account while this was running, so don't leave the picture behind.
    if (!data.length) await files.remove([path]);
  } catch (error) {
    console.error(`Render ${renderId} failed:`, error);
    await admin
      .from("renders")
      .update({ status: "failed", error: "The try-on didn't work this time." })
      .eq("id", renderId);
  }
}

/** Removes every photo, garment, look and the account itself. */
export async function deleteEverything() {
  const session = await currentSession();
  if (!session) redirect("/welcome");
  const admin = adminClient();
  const files = admin.storage.from(BUCKET);
  for (const folder of ["body", "garments", "renders"]) {
    for (;;) {
      const { data, error } = await files.list(`${session.userId}/${folder}`, { limit: 100 });
      if (error) throw error;
      if (!data.length) break;
      const removed = await files.remove(data.map((f) => `${session.userId}/${folder}/${f.name}`));
      if (removed.error) throw removed.error;
      if (!removed.data.length) throw new Error("Some files could not be deleted");
    }
  }
  const { error } = await admin.auth.admin.deleteUser(session.userId);
  if (error) throw error;
  await session.supabase.auth.signOut({ scope: "local" });
  redirect("/welcome");
}

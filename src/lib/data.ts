import "server-only";
import { currentSession } from "./auth";
import { BUCKET, type UserClient } from "./supabase/server";
import type { Category } from "./categories";
import type { Tables } from "./supabase/types";

const URL_TTL_SECONDS = 60 * 60;
/** A render still unfinished after this long has died with its server. */
const STALE_MS = 5 * 60 * 1000;

export type Garment = { id: string; name: string; category: Category; imageUrl: string };
export type Look = {
  id: string;
  state: "working" | "done" | "failed";
  error: string | null;
  isSample: boolean;
  imageUrl: string | null;
  garments: Garment[];
};

export function isStale(render: Pick<Tables<"renders">, "status" | "started_at">) {
  const unfinished = render.status === "queued" || render.status === "running";
  return unfinished && Date.now() - Date.parse(render.started_at) > STALE_MS;
}

async function signedUrls(supabase: UserClient, paths: string[]) {
  if (!paths.length) return new Map<string, string>();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, URL_TTL_SECONDS);
  if (error) throw error;
  return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
}

export async function getCloset(): Promise<Garment[]> {
  const session = await currentSession();
  if (!session) return [];
  const { data, error } = await session.supabase
    .from("garments")
    .select("id, name, category, image_path")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const urls = await signedUrls(
    session.supabase,
    data.map((g) => g.image_path),
  );
  return data.map((g) => ({ id: g.id, name: g.name, category: g.category, imageUrl: urls.get(g.image_path) ?? "" }));
}

export async function getBodyPhotoUrl(): Promise<string | null> {
  const session = await currentSession();
  if (!session) return null;
  const { data, error } = await session.supabase.from("body_photos").select("image_path").maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await signedUrls(session.supabase, [data.image_path])).get(data.image_path) ?? null;
}

export async function getLooks(id?: string): Promise<Look[]> {
  const session = await currentSession();
  if (!session) return [];
  let query = session.supabase
    .from("renders")
    .select("id, status, error, provider, image_path, started_at, garments(id, name, category, image_path)")
    .order("created_at", { ascending: false })
    .limit(60);
  if (id) query = query.eq("id", id);
  const { data, error } = await query;
  if (error) throw error;
  const urls = await signedUrls(session.supabase, [
    ...new Set(data.flatMap((r) => [r.image_path, ...r.garments.map((g) => g.image_path)]).filter((p) => p !== null)),
  ]);
  return data.map((r) => ({
    id: r.id,
    state: r.status === "done" ? "done" : r.status === "failed" || isStale(r) ? "failed" : "working",
    error: r.error,
    isSample: r.provider === "sample",
    imageUrl: r.image_path ? (urls.get(r.image_path) ?? null) : null,
    garments: r.garments.map((g) => ({
      id: g.id,
      name: g.name,
      category: g.category,
      imageUrl: urls.get(g.image_path) ?? "",
    })),
  }));
}

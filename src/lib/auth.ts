import "server-only";
import { userClient } from "./supabase/server";

/** Current session, or null for someone who hasn't added anything yet. */
export async function currentSession() {
  const supabase = await userClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, userId: data.user.id } : null;
}

/** For Server Actions: starts an anonymous account on the first save. */
export async function ensureSession() {
  const existing = await currentSession();
  if (existing) return existing;
  const supabase = await userClient();
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) throw new Error("Could not start a session", { cause: error });
  return { supabase, userId: data.user.id };
}

import "server-only";
import { redirect } from "next/navigation";
import { userClient } from "./supabase/server";

/** Current session, or null for someone who hasn't added anything yet. */
export async function currentSession() {
  const supabase = await userClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, userId: data.user.id } : null;
}

/** For Server Actions that save something. */
export async function requireSession() {
  return (await currentSession()) ?? redirect("/welcome");
}

/**
 * Stands in for Google sign-in: starts a guest account tied to this browser.
 * There is no way back into it once the cookie is gone, so the app has no "Sign out" yet.
 */
export async function signInAsGuest() {
  const existing = await currentSession();
  if (existing) return existing;
  const supabase = await userClient();
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) throw new Error("Could not start a session", { cause: error });
  return { supabase, userId: data.user.id };
}

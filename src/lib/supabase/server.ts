import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { env } from "../env";
import type { Database } from "./types";

export const BUCKET = "wardrobe";

/** Acts as the signed-in person. Row-level security applies. */
export async function userClient() {
  const store = await cookies();
  // Supabase checks the clock for token expiry, which Next.js only allows at request time.
  await io();
  return createServerClient<Database>(env.supabaseUrl, env.supabasePublishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components can't set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** Bypasses row-level security. Use only for writes people must not make themselves. */
export function adminClient() {
  return createClient<Database>(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type UserClient = Awaited<ReturnType<typeof userClient>>;

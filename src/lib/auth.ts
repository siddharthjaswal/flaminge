import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous } from "better-auth/plugins";
import { and, count, eq, gte, lt } from "drizzle-orm";
import { io } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { closetOf } from "./closet";
import { db } from "./db";
import * as schema from "./db/schema";
import { env } from "./env";

const YEAR = 60 * 60 * 24 * 365;
const HOUR_MS = 60 * 60 * 1000;
const GUESTS_PER_ADDRESS_PER_HOUR = 30;

const createAuth = () =>
  betterAuth({
    baseURL: env.appUrl,
    secret: env.authSecret,
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    // A guest can't sign back in, so losing the session would lose the closet. Keep it for a year.
    session: { expiresIn: YEAR },
    advanced: { database: { generateId: "uuid" }, ipAddress: { disableIpTracking: true } },
    plugins: [anonymous({ emailDomainName: "guest.invalid" }), nextCookies()],
  });

// Created on first use, because the build runs without a database or a secret.
let instance: ReturnType<typeof createAuth> | undefined;
const auth = () => (instance ??= createAuth());

/** The signed-in person's id and closet, or null. Looked up once per page. */
export const currentSession = cache(async () => {
  const requestHeaders = await headers();
  // Better Auth checks the clock for expiry, which Next.js only allows at request time.
  await io();
  const found = await auth().api.getSession({ headers: requestHeaders });
  return found ? { userId: found.user.id, closet: closetOf(found.user.id) } : null;
});

/** For anything that needs an account. Everyone else goes to the intro page. */
export async function requireSession() {
  return (await currentSession()) ?? redirect("/welcome");
}

/**
 * Stands in for Google sign-in: starts a guest account tied to this browser.
 * There is no way back into it once the cookie is gone, so the app has no "Sign out" yet.
 */
export async function signInAsGuest(): Promise<{ error: string } | null> {
  if (await currentSession()) return null;
  const requestHeaders = await headers();
  if (!(await claimGuestSlot(requestHeaders))) {
    return { error: "Too many new accounts from your network. Try again in an hour." };
  }
  await auth().api.signInAnonymous({ headers: requestHeaders });
  return null;
}

async function claimGuestSlot(requestHeaders: Headers) {
  // The last address is the one our own proxy added. Anything before it could be made up.
  const address = requestHeaders.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  const { guestSignup } = schema;
  const hourAgo = new Date(Date.now() - HOUR_MS);
  await db().delete(guestSignup).where(lt(guestSignup.createdAt, hourAgo));
  const [recent] = await db()
    .select({ n: count() })
    .from(guestSignup)
    .where(and(eq(guestSignup.address, address), gte(guestSignup.createdAt, hourAgo)));
  if (recent.n >= GUESTS_PER_ADDRESS_PER_HOUR) return false;
  await db().insert(guestSignup).values({ address });
  return true;
}

/** Clears the cookie in this browser. */
export async function endSession() {
  await auth().api.signOut({ headers: await headers() });
}

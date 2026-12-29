import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous } from "better-auth/plugins";
import { and, count, eq, gte, lt } from "drizzle-orm";
import { io } from "next/cache";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { closetOf } from "./closet";
import { db } from "./db";
import * as schema from "./db/schema";
import { env } from "./env";
import { isInvited } from "./invites";
import { noteVisit, overview } from "./monitor";
import { NOT_INVITED } from "./sign-in-errors";

const DAY = 60 * 60 * 24;
const HOUR_MS = 60 * 60 * 1000;
const GUESTS_PER_ADDRESS_PER_HOUR = 30;

const createAuth = () => {
  const { google } = env;
  const plugins = [...(google ? [] : [anonymous({ emailDomainName: "guest.invalid" })]), nextCookies()];
  return betterAuth({
    baseURL: env.appUrl,
    secret: env.authSecret,
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    // A guest can't sign back in, so losing the session would lose the closet. Keep theirs for a year.
    session: { expiresIn: google ? 60 * DAY : 365 * DAY },
    socialProviders: google ? { google: { ...google, prompt: "select_account" } } : {},
    account: { encryptOAuthTokens: true, accountLinking: { enabled: false } },
    databaseHooks: google
      ? {
          user: {
            create: {
              before: async (person) => {
                await refuseUninvited(person);
                return { data: { ...person, image: null } }; // Not used, so not kept.
              },
            },
          },
          session: {
            create: {
              before: async ({ userId }) => {
                const [person] = await db().select().from(schema.user).where(eq(schema.user.id, userId));
                await refuseUninvited(person);
              },
            },
          },
        }
      : {},
    onAPIError: { errorURL: `${env.appUrl}/welcome` },
    advanced: { database: { generateId: "uuid" }, ipAddress: { disableIpTracking: true } },
    plugins,
  });
};

async function refuseUninvited(person?: { email: string; emailVerified: boolean }) {
  if (person?.emailVerified && (await isInvited(person.email))) return;
  throw new APIError("FORBIDDEN", { code: NOT_INVITED, message: "Not on the invite list" });
}

// Created on first use, because the build runs without a database or a secret.
let instance: ReturnType<typeof createAuth> | undefined;
const auth = () => (instance ??= createAuth());

/** The signed-in person and their closet, or null. Looked up once per page. */
export const currentSession = cache(async () => {
  const requestHeaders = await headers();
  // Better Auth checks the clock for expiry, which Next.js only allows at request time.
  await io();
  const found = await auth().api.getSession({ headers: requestHeaders });
  if (!found) return null;
  // Taking someone off the list signs them out straight away.
  if (env.google && !(await isInvited(found.user.email))) return null;
  const { id: userId, email, emailVerified } = found.user;
  await noteVisit(userId);
  return {
    userId,
    email: env.google ? email : null,
    isAdmin: emailVerified && env.adminEmails.includes(email.toLowerCase()),
    closet: closetOf(userId),
  };
});

/** For anything that needs an account. Everyone else goes to the intro page. */
export async function requireSession() {
  return (await currentSession()) ?? redirect("/welcome");
}

/** For the Stats page, and the only way to its numbers. To everyone else it doesn't exist. */
export async function requireAdmin() {
  const session = await requireSession();
  if (!session.isAdmin) notFound();
  return { overview };
}

/** The address of Google's sign-in page. They come back through the intro page, which sends them on to `next`. */
export async function startGoogleSignIn(next: string) {
  const back = `/welcome?next=${encodeURIComponent(next).replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`;
  const { url } = await auth().api.signInSocial({
    body: { provider: "google", callbackURL: back, errorCallbackURL: back, disableRedirect: true },
    headers: await headers(),
  });
  if (!url) throw new Error("Google sign-in gave no address");
  return url;
}

export async function finishGoogleSignIn(request: Request) {
  return env.google ? auth().handler(request) : new Response("Not found", { status: 404 });
}

/**
 * Stands in for Google when there are no keys: starts a guest account tied to this browser.
 * There is no way back into it once the cookie is gone, so guests aren't offered "Sign out".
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

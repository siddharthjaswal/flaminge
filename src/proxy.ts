import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Sends visitors without a session cookie to the intro page. This is only a shortcut:
 * the cookie isn't checked here, and every page and action checks the real session itself.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isRead = request.method === "GET" || request.method === "HEAD";
  // These need no account: the intro, our promises, shared looks and votes.
  const isOpen = ["/welcome", "/privacy", "/terms", "/refunds"].includes(pathname) || pathname.startsWith("/s/") || pathname.startsWith("/v/");
  if (!isRead || isOpen || getSessionCookie(request)) return NextResponse.next();

  const target = new URL("/welcome", request.url);
  // Keeps a link shared from another app, so it's still there after signing in.
  if (pathname !== "/") target.searchParams.set("next", pathname + search);
  return NextResponse.redirect(target);
}

export const config = {
  matcher: ["/((?!_next/|__nextjs|photos/|scenes/|samples/|api/|manifest.webmanifest|.*\\.(?:png|svg|ico)$).*)"],
};

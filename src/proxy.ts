import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Sends signed-out visitors to the intro page, and keeps the session cookie fresh for everyone else. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  let signedIn = false;

  if (request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    const supabase = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    signedIn = Boolean(data.user);
  }

  // Server Actions check the session themselves.
  if (request.method !== "GET" && request.method !== "HEAD") return response;

  const { pathname, search } = request.nextUrl;
  const onWelcome = pathname === "/welcome";
  if (signedIn !== onWelcome) return response;

  const target = new URL(signedIn ? "/" : "/welcome", request.url);
  // Keeps a link shared from another app, so it's still there after signing in.
  if (!signedIn && pathname !== "/") target.searchParams.set("next", pathname + search);
  const redirect = NextResponse.redirect(target);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/|__nextjs|manifest.webmanifest|.*\\.(?:png|svg|ico)$).*)"],
};

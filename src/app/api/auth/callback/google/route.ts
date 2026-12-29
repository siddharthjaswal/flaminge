import { connection } from "next/server";
import { finishGoogleSignIn } from "@/lib/auth";

/** Where Google sends people back to. The only part of the sign-in library that is reachable from outside. */
export async function GET(request: Request) {
  // Without this, Next.js would run it once during the build, before there are any keys, and keep that answer.
  await connection();
  return finishGoogleSignIn(request);
}

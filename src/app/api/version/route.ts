import { connection } from "next/server";

/** Which release is live, so an open page can tell whether it's an old one. */
export async function GET() {
  await connection();
  return Response.json({ release: process.env.NEXT_PUBLIC_RELEASE }, { headers: { "cache-control": "no-store" } });
}

import { connection } from "next/server";
import { isHealthy } from "@/lib/health";

export async function GET() {
  await connection();
  const ok = await isHealthy();
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}

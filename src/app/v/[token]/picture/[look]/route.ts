import { openPoll } from "@/lib/closet";

/** One of the looks being voted on. Checked every time, so it goes as soon as the vote is over. */
export async function GET(_request: Request, { params }: RouteContext<"/v/[token]/picture/[look]">) {
  const { token, look } = await params;
  const found = await (await openPoll(token))?.picture(look);
  if (!found) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(found.picture), {
    headers: {
      "content-type": found.isCutout ? "image/webp" : "image/jpeg",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

import { sharedLook } from "@/lib/closet";
import { linkPreview } from "@/lib/sticker";

/** The picture chat apps show next to the link. */
export async function GET(_request: Request, { params }: RouteContext<"/s/[token]/preview">) {
  const look = await sharedLook((await params).token);
  const picture = await look?.picture();
  if (!look || !picture) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(look.isCutout ? await linkPreview(picture) : picture), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

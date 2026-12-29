import { sharedLook } from "@/lib/closet";

/** The look on its own. Checked every time, so it goes as soon as someone stops sharing. */
export async function GET(_request: Request, { params }: RouteContext<"/s/[token]/picture">) {
  const look = await sharedLook((await params).token);
  const picture = await look?.picture();
  if (!look || !picture) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(picture), {
    headers: {
      "content-type": look.isCutout ? "image/webp" : "image/jpeg",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

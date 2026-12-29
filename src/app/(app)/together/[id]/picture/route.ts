import { currentSession } from "@/lib/auth";
import { isUuid } from "@/lib/uuid";

/** The picture of everyone, for the people in it and nobody else. */
export async function GET(_request: Request, { params }: RouteContext<"/together/[id]/picture">) {
  const { id } = await params;
  const session = await currentSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const picture = isUuid(id) && (await session.closet.togetherPicture(id));
  if (!picture) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(picture), {
    headers: {
      "content-type": "image/webp",
      // Kept only briefly, so it goes soon after someone takes themselves out.
      "cache-control": "private, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}

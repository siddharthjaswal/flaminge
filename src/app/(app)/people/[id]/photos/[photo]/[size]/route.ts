import { currentSession } from "@/lib/auth";
import { isPhotoSize, PHOTO_TYPE } from "@/lib/photos";
import { isUuid } from "@/lib/uuid";

/** Serves pictures of a friend's clothes. Never photos of the friend, and only while you share closets. */
export async function GET(_request: Request, { params }: RouteContext<"/people/[id]/photos/[photo]/[size]">) {
  const { id, photo, size } = await params;
  const session = await currentSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const found = isPhotoSize(size) && isUuid(id) && isUuid(photo) && (await session.closet.friendPhoto(id, photo, size));
  if (!found) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(found), {
    headers: {
      "content-type": PHOTO_TYPE[size],
      // Kept only briefly, so the pictures go soon after someone stops sharing.
      "cache-control": "private, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}

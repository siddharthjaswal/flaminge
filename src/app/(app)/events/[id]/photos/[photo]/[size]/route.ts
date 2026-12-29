import { currentSession } from "@/lib/auth";
import { isPhotoSize, PHOTO_TYPE } from "@/lib/photos";
import { isUuid } from "@/lib/uuid";

/** A piece someone is wearing to an event, for the people in the room. Cut-outs only: photos can show a home. */
export async function GET(_request: Request, { params }: RouteContext<"/events/[id]/photos/[photo]/[size]">) {
  const { id, photo, size } = await params;
  const session = await currentSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const found = isPhotoSize(size) && size !== "full" && isUuid(id) && isUuid(photo) && (await session.closet.eventPhoto(id, photo, size));
  if (!found) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(found), {
    headers: { "content-type": PHOTO_TYPE[size], "cache-control": "private, max-age=300", "x-content-type-options": "nosniff" },
  });
}

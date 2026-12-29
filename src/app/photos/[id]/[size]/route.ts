import { currentSession } from "@/lib/auth";
import { PHOTO_TYPE, readPhoto } from "@/lib/photos";

/** Serves people their own photos. The address of a photo never changes, so the browser can keep it. */
export async function GET(_request: Request, { params }: RouteContext<"/photos/[id]/[size]">) {
  const { id, size } = await params;
  if (size !== "full" && size !== "thumb") return new Response("Not found", { status: 404 });
  const session = await currentSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const photo = await readPhoto(session.userId, id, size);
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo), {
    headers: {
      "content-type": PHOTO_TYPE[size],
      // "private" keeps it out of shared caches such as a CDN.
      "cache-control": "private, max-age=2592000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}

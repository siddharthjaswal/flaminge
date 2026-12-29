import { currentSession } from "@/lib/auth";
import { clothesSticker, isStickerKind, personSticker } from "@/lib/sticker";
import { stickerFormat, stickerResponse } from "@/lib/sticker-response";
import { isUuid } from "@/lib/uuid";

/** Makes a sticker of the owner's look: them, or just the clothes. `?view=` picks another view of them. */
export async function GET(request: Request, { params }: RouteContext<"/looks/[id]/sticker/[kind]">) {
  const { id, kind } = await params;
  const session = await currentSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const view = new URL(request.url).searchParams.get("view");
  if (view !== null && !isUuid(view)) return new Response("Not found", { status: 404 });
  const look = isUuid(id) && isStickerKind(kind) ? await session.closet.lookCutouts(id, view) : null;
  if (!look || !isStickerKind(kind)) return new Response("Not found", { status: 404 });

  const format = stickerFormat(request);
  const pieces = look.pieces.flatMap(({ category, cutout }) => (cutout ? [{ category, cutout }] : []));
  const sticker =
    kind === "clothes"
      ? pieces.length > 0 && (await clothesSticker(pieces, format))
      : look.person && (await personSticker(look.person, kind, format));
  return sticker ? stickerResponse(sticker, format) : new Response("Not found", { status: 404 });
}

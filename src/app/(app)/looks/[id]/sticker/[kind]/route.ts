import { currentSession } from "@/lib/auth";
import { clothesSticker, isStickerKind, personSticker } from "@/lib/sticker";
import { isUuid } from "@/lib/uuid";

/** Makes a sticker of the owner's look. WebP is what chat apps want, and `?png` is for the clipboard and saving. */
export async function GET(request: Request, { params }: RouteContext<"/looks/[id]/sticker/[kind]">) {
  const { id, kind } = await params;
  const session = await currentSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const look = isUuid(id) && isStickerKind(kind) ? await session.closet.lookCutouts(id) : null;
  if (!look || !isStickerKind(kind)) return new Response("Not found", { status: 404 });

  const format = new URL(request.url).searchParams.has("png") ? "png" : "webp";
  const pieces = look.pieces.flatMap(({ category, cutout }) => (cutout ? [{ category, cutout }] : []));
  const sticker =
    kind === "clothes"
      ? pieces.length > 0 && (await clothesSticker(pieces, format))
      : look.person && (await personSticker(look.person, kind, format));
  if (!sticker) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(sticker), {
    headers: {
      "content-type": `image/${format}`,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}

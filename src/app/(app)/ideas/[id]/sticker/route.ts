import { currentSession } from "@/lib/auth";
import { clothesSticker } from "@/lib/sticker";
import { stickerFormat, stickerResponse } from "@/lib/sticker-response";
import { isUuid } from "@/lib/uuid";

/** Makes a sticker of an outfit idea: just the clothes, before anyone has tried them on. */
export async function GET(request: Request, { params }: RouteContext<"/ideas/[id]/sticker">) {
  const { id } = await params;
  const session = await currentSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const pieces = isUuid(id) ? await session.closet.ideaCutouts(id) : null;
  if (!pieces) return new Response("Not found", { status: 404 });
  const format = stickerFormat(request);
  return stickerResponse(await clothesSticker(pieces, format), format);
}

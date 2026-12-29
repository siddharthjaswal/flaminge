import { currentSession } from "@/lib/auth";
import { personSticker } from "@/lib/sticker";
import { stickerFormat, stickerResponse } from "@/lib/sticker-response";
import { isUuid } from "@/lib/uuid";

/** A sticker of everyone, for the people in it. */
export async function GET(request: Request, { params }: RouteContext<"/together/[id]/sticker">) {
  const { id } = await params;
  const session = await currentSession();
  if (!session) return new Response("Sign in first", { status: 401 });
  const picture = isUuid(id) && (await session.closet.togetherPicture(id));
  if (!picture) return new Response("Not found", { status: 404 });
  const format = stickerFormat(request);
  return stickerResponse(await personSticker(picture, "full", format), format);
}

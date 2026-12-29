import { openPoll } from "@/lib/closet";
import { linkPreview, sideBySide } from "@/lib/sticker";

/** The picture chat apps show next to the link: the looks next to each other. */
export async function GET(_request: Request, { params }: RouteContext<"/v/[token]/preview">) {
  const poll = await openPoll((await params).token);
  const pictures = poll ? await Promise.all(poll.looks.filter((l) => l.isCutout).map((l) => poll.picture(l.id))) : [];
  const found = pictures.flatMap((p) => (p ? [p.picture] : []));
  if (!found.length) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await linkPreview(await sideBySide(found))), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

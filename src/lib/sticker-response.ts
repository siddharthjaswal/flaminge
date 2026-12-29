import "server-only";
import type { StickerFormat } from "./sticker";

/** WebP is what chat apps want. `?png` is for the clipboard and for saving. */
export const stickerFormat = (request: Request): StickerFormat =>
  new URL(request.url).searchParams.has("png") ? "png" : "webp";

/** Only ever for the person whose clothes these are. */
export function stickerResponse(sticker: Buffer, format: StickerFormat) {
  return new Response(new Uint8Array(sticker), {
    headers: {
      "content-type": `image/${format}`,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}

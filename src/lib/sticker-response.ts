import "server-only";
import type { StickerFormat } from "./sticker";

/** A small WebP to look at, `?png` to copy, save and make a sticker of, and `?card` to send as a photo. */
export function stickerFormat(request: Request): StickerFormat {
  const asked = new URL(request.url).searchParams;
  return asked.has("card") ? "card" : asked.has("png") ? "png" : "webp";
}

/** Only ever for the person whose clothes these are. */
export function stickerResponse(sticker: Buffer, format: StickerFormat) {
  return new Response(new Uint8Array(sticker), {
    headers: {
      "content-type": `image/${format === "card" ? "jpeg" : format}`,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}

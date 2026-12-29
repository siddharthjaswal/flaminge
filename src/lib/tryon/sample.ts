import "server-only";
import sharp from "sharp";
import type { TryOnProvider } from "./types";

/** Stand-in used when no API key is set: pins the chosen clothes along the bottom of the photo. */
export const sampleProvider: TryOnProvider = {
  id: "sample",
  async tryOn({ person, garments }) {
    const width = 900;
    const height = 1200;
    const gap = 20;
    const tile = Math.min(240, Math.floor((width - gap * (garments.length + 1)) / garments.length));
    const left = Math.floor((width - garments.length * tile - (garments.length - 1) * gap) / 2);
    const tiles = await Promise.all(
      garments.map(async (garment, i) => ({
        input: await sharp(garment.image)
          .resize(tile - 16, tile - 16, { fit: "cover" })
          .extend({ top: 8, bottom: 8, left: 8, right: 8, background: "#ffffff" })
          .toBuffer(),
        left: left + i * (tile + gap),
        top: height - tile - gap,
      })),
    );
    return sharp(person).resize(width, height, { fit: "cover" }).composite(tiles).jpeg().toBuffer();
  },
};

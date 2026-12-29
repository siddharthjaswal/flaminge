import "server-only";
import sharp from "sharp";

/** Re-encodes to an upright JPEG. This also strips EXIF data, including GPS location. */
export async function normaliseImage(input: Buffer) {
  return sharp(input, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize(1536, 1536, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 88 })
    .toBuffer();
}

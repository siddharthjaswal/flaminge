import "server-only";
import sharp from "sharp";
import { swatchesFromPixels, type Swatch } from "./colour.ts";

/** The colours of a cut-out. Small is enough: a thread is not a colour. */
export async function measureColours(cutout: Buffer): Promise<Swatch[]> {
  const { data } = await sharp(cutout)
    .resize(72, 72, { fit: "inside", kernel: "nearest" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return swatchesFromPixels(data);
}

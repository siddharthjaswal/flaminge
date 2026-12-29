import "server-only";
import sharp from "sharp";
import { clearPlainBackground } from "./plain-background";
import { figures, quarters } from "./sheet";

const LIMIT = { limitInputPixels: 50_000_000 };

/** Re-encodes to an upright JPEG. This also strips EXIF data, including GPS location. */
export async function normaliseImage(input: Buffer, background = "#ffffff") {
  return sharp(input, LIMIT)
    .rotate()
    .resize(1536, 1536, { fit: "inside", withoutEnlargement: true })
    .flatten({ background })
    .jpeg({ quality: 88 })
    .toBuffer();
}

/** How solid a pixel must be to count, and how many a line needs. Ignores faint haze and stray specks. */
const SOLID = 96;
const ENOUGH = 3;

/**
 * Trims a picture down to what's in it, so every piece hangs from the same height and everyone stands
 * on the floor. Null when the background isn't really see-through.
 */
export async function trimCutout(input: Buffer) {
  const image = sharp(input, LIMIT);
  const { hasAlpha } = await image.metadata();
  if (!hasAlpha) return null;
  const { data, info } = await image.clone().extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const rows = new Uint32Array(height);
  const columns = new Uint32Array(width);
  let solid = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[y * width + x] < SOLID) continue;
      rows[y]++;
      columns[x]++;
      solid++;
    }
  }
  const share = solid / (width * height);
  if (share < 0.02 || share > 0.95) return null;
  const inside = (n: number) => n >= ENOUGH;
  const top = rows.findIndex(inside);
  const left = columns.findIndex(inside);
  const bottom = rows.findLastIndex(inside);
  const right = columns.findLastIndex(inside);
  if (top < 0 || left < 0) return null;
  return image
    .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .webp({ quality: 90, alphaQuality: 95 })
    .toBuffer();
}

/** Cuts a see-through two-by-two sheet into its four pieces, each trimmed. A quarter with nothing usable is null. */
export async function splitSheet(input: Buffer): Promise<(Buffer | null)[]> {
  const image = sharp(input, LIMIT);
  if (!(await image.metadata()).hasAlpha) return [];
  const { data, info } = await image.clone().extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
  const boxes = quarters(data, info.width, info.height, SOLID);
  if (!boxes) return [];
  return Promise.all(boxes.map(async (box) => trimCutout(await image.clone().extract(box).png().toBuffer())));
}

/**
 * Cuts a see-through picture of people side by side into one picture each. All get the same height, with
 * the space above their head, so someone sitting isn't blown up to the size of someone standing.
 */
export async function splitFigures(input: Buffer, expected: number): Promise<Buffer[]> {
  const image = sharp(input, LIMIT);
  if (!(await image.metadata()).hasAlpha) return [];
  const { data, info } = await image.clone().extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
  const boxes = figures(data, info.width, info.height, expected, SOLID);
  if (!boxes) return [];
  const tallest = Math.max(...boxes.map((b) => b.height));
  return Promise.all(
    boxes.map(async (box) => {
      const person = await image.clone().extract(box).png().toBuffer();
      return sharp(person)
        .extend({ top: tallest - box.height, background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 90, alphaQuality: 95 })
        .toBuffer();
    }),
  );
}

/** Cuts a piece out of a plain shop backdrop without any AI. Null when the backdrop isn't plain. */
export async function clearBackdrop(jpeg: Buffer) {
  const { data, info } = await sharp(jpeg, LIMIT).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const cleared = clearPlainBackground({ data, width, height });
  return cleared && trimCutout(await sharp(cleared, { raw: { width, height, channels: 4 } }).png().toBuffer());
}

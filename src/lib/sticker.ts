import "server-only";
import sharp from "sharp";
import type { Category } from "./categories";

/** What WhatsApp and Telegram both ask for: a see-through square with a white edge, under 100 KB. */
const STICKER = 512;
/** A card is sent as an ordinary photo, so it's bigger. */
const CARD = 1080;
const MAX_BYTES = 100 * 1024;
/** Measurements that grow with the picture. */
const sizes = (format: StickerFormat) => {
  const size = format === "card" ? CARD : STICKER;
  const [edge, margin] = [Math.round(size / 64), Math.round(size * (format === "card" ? 0.05 : 0.012))];
  return { size, edge, start: edge + margin, room: size - 2 * (edge + margin) };
};

export const STICKERS = ["half", "full", "clothes"] as const;
export type StickerKind = (typeof STICKERS)[number];
export const isStickerKind = (value: string): value is StickerKind => STICKERS.some((kind) => kind === value);
/** `card` has a background, for sending as a photo: chat apps fill anything see-through in a photo with black. */
export type StickerFormat = "webp" | "png" | "card";

const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
const blank = (size: number) => sharp({ create: { width: size, height: size, channels: 4, background: CLEAR } });

/** Spreads a shape outwards by the width of the edge, then smooths it. */
async function grow(alpha: Buffer, size: number, edge: number) {
  const out = Buffer.alloc(alpha.length);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (alpha[y * size + x] < 128) continue;
      for (let dy = -edge; dy <= edge; dy++) {
        const row = y + dy;
        if (row < 0 || row >= size) continue;
        const reach = Math.floor(Math.sqrt(edge * edge - dy * dy));
        out.fill(255, row * size + Math.max(0, x - reach), row * size + Math.min(size, x + reach + 1));
      }
    }
  }
  return sharp(out, { raw: { width: size, height: size, channels: 1 } }).blur(0.8).extractChannel(0).raw().toBuffer();
}

/** Puts a white edge around whatever is in the picture, like a die-cut sticker. */
async function finish(art: Buffer, format: StickerFormat) {
  const { size, edge: width } = sizes(format);
  const reach = await grow(await sharp(art).extractChannel("alpha").raw().toBuffer(), size, width);
  const edge = await sharp({ create: { width: size, height: size, channels: 3, background: "#ffffff" } })
    .joinChannel(reach, { raw: { width: size, height: size, channels: 1 } })
    .png()
    .toBuffer();
  const sticker = await blank(size)
    .composite([{ input: edge }, { input: art }])
    .png()
    .toBuffer();
  if (format === "png") return sticker;
  if (format === "card") {
    const sunset = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <linearGradient id="s" x2="0" y2="1"><stop stop-color="#ffd0e4"/><stop offset=".6" stop-color="#ff8fb0"/><stop offset="1" stop-color="#ffc36b"/></linearGradient>
      <rect width="100%" height="100%" fill="url(#s)"/><circle cx="50%" cy="56%" r="34%" fill="#ffe27a"/></svg>`);
    return sharp(sunset).composite([{ input: sticker }]).jpeg({ quality: 88 }).toBuffer();
  }
  for (const quality of [90, 75, 60, 45]) {
    const webp = await sharp(sticker).webp({ quality, alphaQuality: 90 }).toBuffer();
    if (webp.length <= MAX_BYTES || quality === 45) return webp;
  }
  throw new Error("unreachable");
}

/** A sticker of the person: head to toe, or from the waist up, which reads better at chat size. */
export async function personSticker(cutout: Buffer, kind: "half" | "full", format: StickerFormat) {
  // Someone sitting has empty space above their head, which would push them down.
  cutout = await sharp(cutout).trim({ background: CLEAR }).toBuffer();
  const { width, height } = await sharp(cutout).metadata();
  const shown = kind === "half" ? sharp(cutout).extract({ left: 0, top: 0, width, height: Math.round(height * 0.5) }) : sharp(cutout);
  const person = await shown.png().toBuffer();
  const { size, room } = sizes(format);
  const fitted = await sharp(person).resize(room, room, { fit: "inside" }).png().toBuffer({ resolveWithObject: true });
  const art = await blank(size)
    .composite([
      {
        input: fitted.data,
        left: Math.round((size - fitted.info.width) / 2),
        top: Math.round((size - fitted.info.height) / 2),
      },
    ])
    .png()
    .toBuffer();
  return finish(art, format);
}

/** Left, top, width and height of each piece, as shares of the sticker. */
type Spot = [number, number, number, number];
const SPOTS: Record<Exclude<Category, "accessory">, Spot> = {
  top: [0, 0, 0.55, 0.56],
  outerwear: [0.52, 0, 0.48, 0.47],
  bottom: [0.54, 0.14, 0.46, 0.86],
  one_piece: [0, 0, 0.6, 1],
  shoes: [0.06, 0.66, 0.42, 0.34],
};
/** In the gaps between the clothes. */
const EXTRAS: Spot[] = [
  [0.02, 0.575, 0.2, 0.1],
  [0.24, 0.575, 0.2, 0.1],
  [0.44, 0.88, 0.12, 0.12],
];
function spot(category: Category, worn: Category[], nth: number): Spot {
  if (category === "accessory") {
    if (!worn.includes("one_piece")) return EXTRAS[nth] ?? EXTRAS[0];
    return [0.62 + 0.19 * (nth % 2), 0.5 + 0.09 * Math.floor(nth / 2), 0.17, 0.12];
  }
  if (category === "bottom" && worn.includes("outerwear")) return [0.56, 0.45, 0.4, 0.55];
  if (category === "shoes" && worn.includes("one_piece")) return [0.6, 0.68, 0.38, 0.32];
  return SPOTS[category];
}

/** A sticker of just the clothes, for people who'd rather not send themselves. */
export async function clothesSticker(pieces: { category: Category; cutout: Buffer }[], format: StickerFormat) {
  const worn = pieces.map((p) => p.category);
  const { size, start, room } = sizes(format);
  const layers = await Promise.all(
    pieces.map(async ({ category, cutout }, i) => {
      const nth = worn.slice(0, i).filter((c) => c === category).length;
      const [x, y, w, h] = spot(category, worn, nth).map((share) => share * room);
      const { data, info } = await sharp(cutout)
        .resize(Math.round(w), Math.round(h), { fit: "inside" })
        .png()
        .toBuffer({ resolveWithObject: true });
      return {
        input: data,
        left: Math.round(start + x + (w - info.width) / 2),
        top: Math.round(start + y + (h - info.height) / 2),
      };
    }),
  );
  return finish(await blank(size).composite(layers).png().toBuffer(), format);
}

/** The picture chat apps show with a link: the person in front of a sunset. WhatsApp's limit is 600 KB. */
export async function linkPreview(cutout: Buffer) {
  const W = 1200;
  const H = 630;
  const palm =
    "M96 300C92 220 96 150 112 92l8 2C108 152 106 222 112 300ZM115 94C96 60 52 52 14 84c36-14 66-10 101 10ZM115 94C82 82 40 104 26 146c24-32 52-46 89-52ZM115 94C104 48 70 22 34 26c38 12 62 34 81 68ZM115 94C118 48 146 18 184 22c-34 14-54 38-69 72ZM115 94c22-32 58-36 82-10-32-10-54-6-82 10ZM115 94c34-8 66 16 74 56-22-32-42-48-74-56Z";
  const sunset = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <linearGradient id="s" x2="0" y2="1"><stop stop-color="#ffd0e4"/><stop offset=".55" stop-color="#ff8fb0"/><stop offset=".85" stop-color="#ffc36b"/></linearGradient>
    <rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="600" cy="420" r="190" fill="#ffe27a"/>
    <rect y="470" width="${W}" height="90" fill="#18c5cc"/><rect y="556" width="${W}" height="74" fill="#ffe0b0"/>
    <g fill="#2a0f45"><path transform="translate(840 210) scale(1.18)" d="${palm}"/><path transform="translate(330 300) scale(-.88 .88)" d="${palm}"/></g></svg>`);
  const person = await sharp(cutout).resize({ width: W - 40, height: 580, fit: "inside" }).png().toBuffer({ resolveWithObject: true });
  return sharp(sunset)
    .composite([{ input: person.data, left: Math.round((W - person.info.width) / 2), top: H - 20 - person.info.height }])
    .jpeg({ quality: 84 })
    .toBuffer();
}

/** A few people in a row, for a link that offers a choice. */
export async function sideBySide(cutouts: Buffer[]) {
  const HEIGHT = 580;
  const GAP = 24;
  const people = await Promise.all(
    cutouts.map((cutout) => sharp(cutout).resize({ height: HEIGHT }).png().toBuffer({ resolveWithObject: true })),
  );
  const width = people.reduce((sum, p) => sum + p.info.width + GAP, -GAP);
  let left = 0;
  const layers = people.map((p) => {
    const layer = { input: p.data, left, top: 0 };
    left += p.info.width + GAP;
    return layer;
  });
  return sharp({ create: { width, height: HEIGHT, channels: 4, background: CLEAR } }).composite(layers).png().toBuffer();
}

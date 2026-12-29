// Regenerates the app icons from their SVGs: node scripts/make-icons.mjs
import sharp from "sharp";

const path = (file) => new URL(`../${file}`, import.meta.url).pathname;
for (const [source, file, size] of [
  ["src/app/icon.svg", "public/icon-192.png", 192],
  ["src/app/icon.svg", "public/icon-512.png", 512],
  ["src/app/icon.svg", "src/app/apple-icon.png", 180],
  // Android crops this one to a circle or squircle, so she sits smaller in the middle.
  ["public/icon-maskable.svg", "public/icon-maskable-512.png", 512],
]) {
  await sharp(path(source), { density: 300 }).resize(size, size).png().toFile(path(file));
}

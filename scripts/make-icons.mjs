// Regenerates the app icons from src/app/icon.svg: node scripts/make-icons.mjs
import sharp from "sharp";

const source = new URL("../src/app/icon.svg", import.meta.url).pathname;
for (const [file, size] of [
  ["public/icon-192.png", 192],
  ["public/icon-512.png", 512],
  ["src/app/apple-icon.png", 180],
]) {
  await sharp(source, { density: 300 }).resize(size, size).png().toFile(file);
}

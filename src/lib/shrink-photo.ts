const MAX_EDGE = 1600;
/** Four go up together, and the server takes 4 MB. */
const MAX_BYTES = 900_000;

/** Shrinks a photo in the browser. Uploads get faster, and iPhone HEIC files become JPEG in Safari. */
export async function shrinkPhoto(file: Blob) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  let blob = await encode(0.88);
  if (blob && blob.size > MAX_BYTES) blob = await encode(0.6);
  if (!blob) throw new Error("Could not encode photo");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

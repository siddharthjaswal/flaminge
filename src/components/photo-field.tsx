"use client";

import { useEffect, useState } from "react";
import { Photo } from "./photo";

const MAX_EDGE = 1600;

/** Shrinks a photo in the browser. Uploads get faster, and iPhone HEIC files become JPEG in Safari. */
async function shrink(file: File) {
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
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!blob) throw new Error("Could not encode photo");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

export function PhotoField({ label, onPhoto }: { label: string; onPhoto: (photo: File | null) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function choose(file: File | undefined) {
    if (!file) return;
    try {
      const photo = await shrink(file);
      setPreview(URL.createObjectURL(photo));
      setError(null);
      onPhoto(photo);
    } catch {
      setPreview(null);
      setError("That photo couldn't be opened. Try a JPEG or PNG.");
      onPhoto(null);
    }
  }

  return (
    <div>
      <label
        className={`relative grid cursor-pointer place-items-center overflow-hidden bg-white p-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 ${preview ? "aspect-[4/5]" : "aspect-[4/3]"}`}
      >
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
        {preview ? (
          <Photo
            src={preview}
            alt="The photo you chose"
            className="absolute inset-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)] object-contain"
          />
        ) : (
          <span className="text-lg font-bold underline decoration-2 underline-offset-4">{label}</span>
        )}
      </label>
      {preview && <p className="mt-2 text-center">Tap the photo to change it</p>}
      {error && (
        <p role="alert" className="mt-2 bg-white px-4 py-3 text-tomato">
          {error}
        </p>
      )}
    </div>
  );
}

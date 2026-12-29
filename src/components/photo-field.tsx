"use client";

import { useEffect, useState } from "react";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { alertBox } from "./button";
import { Hanger } from "./hanger";
import { Photo } from "./photo";

export function PhotoField({ label, onPhoto }: { label: string; onPhoto: (photo: File | null) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function choose(file: File | undefined) {
    if (!file) return;
    try {
      const photo = await shrinkPhoto(file);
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
        className={`relative grid cursor-pointer place-items-center overflow-hidden bg-panel p-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 ${preview ? "aspect-[4/5]" : "aspect-[4/3]"}`}
      >
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
        {preview ? (
          <Photo
            src={preview}
            alt="The photo you chose"
            className="absolute inset-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)] object-contain"
          />
        ) : (
          <span className="flex flex-col items-center gap-4 text-lg font-semibold">
            <Hanger className="w-20" />
            <span className="underline decoration-1 underline-offset-4">{label}</span>
          </span>
        )}
      </label>
      {preview && <p className="mt-2 text-center">Tap the photo to change it</p>}
      {error && (
        <p role="alert" className={`mt-2 ${alertBox}`}>
          {error}
        </p>
      )}
    </div>
  );
}

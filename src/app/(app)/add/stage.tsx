"use client";

import { useState, type ReactNode } from "react";
import { Hanger } from "@/components/hanger";
import { Photo } from "@/components/photo";

type Props = {
  preview: string | null;
  busy: string | null;
  /** Shown under the empty hanger. */
  children: ReactNode;
  onFiles: (files: File[]) => void;
};

/** Shows the piece the way it will hang in the closet. Photos can be dropped anywhere on it. */
export function Stage({ preview, busy, children, onFiles }: Props) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"));
        if (files.length) onFiles(files);
      }}
      className={`relative flex h-full flex-col items-center overflow-hidden bg-panel px-4 pt-6 pb-5 ${over ? "outline-3 -outline-offset-3 outline-title" : ""}`}
    >
      <div aria-hidden className="absolute inset-x-0 top-7 h-1 bg-rail lg:top-[1.9rem] lg:h-[0.4rem]" />
      <div aria-hidden className="relative flex justify-center gap-3">
        {(busy ? [0, 1, 2] : [0]).map((i) => (
          <Hanger key={i} onRail className={`w-20 shrink-0 lg:w-32 ${busy ? "wave" : ""}`} />
        ))}
      </div>
      {preview && !busy ? (
        <div className="relative -mt-1 flex min-h-0 flex-1 items-start lg:-mt-2">
          <Photo
            eager
            src={preview}
            alt="The piece you're adding"
            className="h-auto max-h-full w-auto max-w-full bg-card object-contain p-1.5 lg:p-2"
          />
        </div>
      ) : (
        <div
          role={busy ? "status" : undefined}
          className="flex flex-1 flex-col items-center justify-center gap-4 text-center"
        >
          {busy ?? children}
        </div>
      )}
    </div>
  );
}

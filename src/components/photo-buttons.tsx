"use client";

import { useEffect, useRef, useState } from "react";
import { alertBox, primaryButton, quietButton } from "./button";

const outlined =
  "flex min-h-12 cursor-pointer items-center justify-center rounded-pill border border-ink px-4 font-semibold whitespace-nowrap lg:px-6 has-focus-visible:outline-3 has-focus-visible:outline-offset-2";

type Props = {
  /** One photo, or several when `many` lets people choose more than one. */
  onFiles: (files: File[]) => void;
  many?: boolean;
  /** Seconds to step back before a computer's camera takes the photo. */
  countdown?: number;
};

/**
 * "Take photo" and "Choose photo". They are separate because many Android phones only offer the gallery
 * when a page asks for any image. Phones open their own camera app; computers get a small camera window.
 */
export function PhotoButtons({ onFiles, many = false, countdown = 0 }: Props) {
  const [camera, setCamera] = useState(false);
  const input = (label: string, capture: boolean) => (
    <label className={`${outlined} ${capture ? "hidden pointer-coarse:flex" : ""}`}>
      <input
        type="file"
        accept="image/*"
        capture={capture ? "environment" : undefined}
        multiple={many && !capture}
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
      {label}
    </label>
  );
  return (
    <div className="flex justify-center gap-2.5">
      {input("Take photo", true)}
      <button type="button" onClick={() => setCamera(true)} className={`${outlined} pointer-coarse:hidden`}>
        Take photo
      </button>
      {input(many ? "Choose photos" : "Choose photo", false)}
      {camera && (
        <Camera
          countdown={countdown}
          onClose={() => setCamera(false)}
          onFile={(file) => {
            setCamera(false);
            onFiles([file]);
          }}
        />
      )}
    </div>
  );
}

type CameraProps = { countdown: number; onClose: () => void; onFile: (file: File) => void };

function Camera({ countdown, onClose, onFile }: CameraProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "ready" | "blocked">("starting");
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    let stream: MediaStream | null = null;
    let closed = false;
    async function start() {
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (closed) return opened.getTracks().forEach((track) => track.stop());
        stream = opened;
        if (video.current) video.current.srcObject = opened;
      } catch {
        if (!closed) setState("blocked");
      }
    }
    start();
    return () => {
      closed = true;
      stream?.getTracks().forEach((track) => track.stop());
      element?.close();
    };
  }, []);

  function take() {
    const source = video.current;
    if (!source?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = source.videoWidth;
    canvas.height = source.videoHeight;
    canvas.getContext("2d")!.drawImage(source, 0, 0);
    canvas.toBlob((blob) => blob && onFile(new File([blob], "photo.jpg", { type: "image/jpeg" })), "image/jpeg", 0.92);
  }

  useEffect(() => {
    if (left === null) return;
    const timer = setTimeout(() => (left > 1 ? setLeft(left - 1) : take()), 1000);
    return () => clearTimeout(timer);
  });

  return (
    <dialog
      ref={dialog}
      aria-label="Take a photo"
      onClose={onClose}
      className="m-auto w-[min(48rem,calc(100vw-2rem))] bg-ground p-5 text-ink backdrop:bg-black/70"
    >
      {state === "blocked" ? (
        <p role="alert" className={alertBox}>
          Your browser isn&rsquo;t letting Flamingle use the camera. Allow it in the address bar, or choose a photo
          instead.
        </p>
      ) : (
        <div className="relative">
          {/* Shown like a mirror, which is easier to pose in. The photo itself isn't flipped. */}
          <video
            ref={video}
            autoPlay
            playsInline
            muted
            onLoadedData={() => setState("ready")}
            className="aspect-video w-full -scale-x-100 bg-panel object-contain"
          />
          {left !== null && (
            <p
              role="status"
              className="absolute inset-0 grid place-items-center text-9xl font-semibold text-white [text-shadow:0_0_1rem_#12041f]"
            >
              {left}
            </p>
          )}
        </div>
      )}
      <div className="mt-4 flex items-center gap-6">
        {state !== "blocked" && (
          <button
            type="button"
            disabled={state !== "ready" || left !== null}
            onClick={() => (countdown ? setLeft(countdown) : take())}
            className={`${primaryButton} max-w-80`}
          >
            {countdown ? `Take photo in ${countdown} seconds` : "Take photo"}
          </button>
        )}
        <button type="button" onClick={onClose} className={quietButton}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { BACKDROPS, onBackdropChange, saveBackdrop, savedBackdrop, type Backdrop as Choice } from "@/lib/backdrop";
import type { Garment } from "@/lib/closet";
import { ClosetRoom } from "./closet-room";
import { Dressed } from "./dressed";
import { Photo } from "./photo";
import { Segmented } from "./segmented";
import { Sunset } from "./sunset";

const useBackdrop = () => useSyncExternalStore<Choice>(onBackdropChange, savedBackdrop, () => "closet");

export function BackdropSwitch({ className }: { className?: string }) {
  return (
    <Segmented
      legend="Backdrop"
      name="backdrop"
      className={className}
      value={useBackdrop()}
      onChange={saveBackdrop}
      options={BACKDROPS}
    />
  );
}

type Props = {
  src: string;
  alt: string;
  isCutout: boolean;
  className?: string;
  /** Clothes to lay over the person, as a quick preview. */
  wearing?: Garment[];
  onDressed?: (dressed: boolean) => void;
};

/** A person standing in front of the chosen backdrop. Photos that still have their own background are shown whole. */
export function Scene({ src, alt, isCutout, className = "", wearing, onDressed }: Props) {
  if (!isCutout) return <Photo eager src={src} alt={alt} className={`bg-panel object-contain ${className}`} />;
  const standing = "absolute inset-x-0 bottom-[5%] h-[84%] w-full object-contain object-bottom";
  const person = <Photo eager src={src} alt={alt} className={standing} />;
  return (
    <div className={`relative isolate overflow-hidden ${className}`}>
      <Backdrop />
      <div aria-hidden className="floor-shadow absolute inset-x-[24%] bottom-[3%] h-[5%]" />
      {wearing ? (
        <Dressed personUrl={src} clothes={wearing} onDrawn={onDressed} className={standing}>
          {person}
        </Dressed>
      ) : (
        person
      )}
    </div>
  );
}

/** Fills whatever it is in. */
export function Backdrop() {
  const backdrop = useBackdrop();
  if (backdrop === "plain") return null;
  if (backdrop === "sunset") {
    return (
      <>
        <Sunset fill className="absolute inset-x-0 top-0 h-[86%] w-full" />
        <div className="absolute inset-x-0 bottom-0 h-[14.2%] bg-(--sand)" />
      </>
    );
  }
  return (
    <div aria-hidden className="room absolute inset-0">
      <ClosetRoom className="absolute inset-0 h-full w-full" />
      <div className="room-picture absolute inset-0" />
    </div>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { BACKDROPS, onBackdropChange, saveBackdrop, savedBackdrop, type Backdrop as Choice } from "@/lib/backdrop";
import { defaultTheme, isCloset, onThemeChange, savedTheme } from "@/lib/theme";
import { ClosetRoom } from "./closet-room";
import { Photo } from "./photo";
import { Segmented } from "./segmented";
import { Sunset } from "./sunset";

/** The closets have a city at dusk where the others have a sunset. */
const useBackdrops = () => {
  const { look } = useSyncExternalStore(onThemeChange, savedTheme, defaultTheme);
  return BACKDROPS.map(([id, name]) => [id, id === "sunset" && isCloset(look) ? "City" : name] as const);
};
const useBackdrop = () => useSyncExternalStore<Choice>(onBackdropChange, savedBackdrop, () => "closet");

export function BackdropSwitch({ className }: { className?: string }) {
  return (
    <Segmented
      legend="Backdrop"
      name="backdrop"
      className={className}
      value={useBackdrop()}
      onChange={saveBackdrop}
      options={useBackdrops()}
    />
  );
}

type Props = {
  src: string;
  alt: string;
  isCutout: boolean;
  className?: string;
  /** Someone is changing what's in it, so a new picture arrives instead of just being there. */
  lively?: boolean;
  /** Further down the page, so it can wait until someone gets there. */
  below?: boolean;
};

/** A person standing in front of the chosen backdrop. Photos that still have their own background are shown whole. */
export function Scene({ src, alt, isCutout, className = "", lively, below }: Props) {
  if (!isCutout) return <Photo eager src={src} alt={alt} className={`bg-panel object-contain ${className}`} />;
  return (
    <div className={`relative isolate overflow-hidden rounded-corner ${className}`}>
      <Backdrop />
      <div aria-hidden className="floor-shadow absolute inset-x-[24%] bottom-[3%] h-[5%]" />
      <Photo
        key={src}
        eager={!below}
        src={src}
        alt={alt}
        className={`absolute inset-x-0 bottom-[5%] h-[84%] w-full object-contain object-bottom ${lively ? "arrive" : ""}`}
      />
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
        <div className="sunset absolute inset-x-0 bottom-0 h-[14.2%] bg-(--sand)" />
        <div className="city-picture absolute inset-0" />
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

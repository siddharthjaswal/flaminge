"use client";

import { useState } from "react";
import { preload } from "react-dom";
import { Rail } from "@/components/rail";
import { Scene } from "@/components/scene";
import { SAMPLE_GARMENTS, wearing } from "@/lib/samples";

const TOPS = SAMPLE_GARMENTS.filter((g) => g.category === "top");
const BOTTOMS = SAMPLE_GARMENTS.filter((g) => g.category === "bottom");

/** The real rails with sample clothes, so people can try the app before signing in. */
export function SampleCloset() {
  const [top, setTop] = useState<string | null>("shirt");
  const [bottom, setBottom] = useState<string | null>("trousers");
  const [started, setStarted] = useState(false);
  const [upper, lower] = [top ?? "shirt", bottom ?? "trousers"];
  // Once someone starts trying things, the rest are fetched ahead, so each is there the moment it's picked.
  if (started) for (const t of TOPS) for (const b of BOTTOMS) preload(wearing(t.id, b.id), { as: "image", fetchPriority: "low" });
  const name = (id: string) => SAMPLE_GARMENTS.find((g) => g.id === id)!.name;
  return (
    <section aria-label="Try the sample closet" onPointerDown={() => setStarted(true)} onKeyDown={() => setStarted(true)}>
      <Scene
        lively
        isCutout
        src={wearing(upper, lower)}
        alt={`A woman wearing: ${name(upper)}, ${name(lower)}`}
        className="h-[35dvh] lg:h-[30rem]"
      />
      <div className="mt-3 flex flex-col gap-3">
        <Rail quietly label="Sample tops" garments={TOPS} emptyHanger="none" selected={top} onSelect={setTop} />
        <Rail quietly label="Sample bottoms" garments={BOTTOMS} emptyHanger="none" selected={bottom} onSelect={setBottom} />
      </div>
      <p className="px-5 text-center">Pick other clothes to change the outfit.</p>
    </section>
  );
}

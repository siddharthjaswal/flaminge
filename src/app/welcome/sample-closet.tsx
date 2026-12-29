"use client";

import { useState } from "react";
import { Figure } from "@/components/figure";
import { Rail } from "@/components/rail";
import { Sunset } from "@/components/sunset";
import { SAMPLE_GARMENTS, type SampleId } from "@/lib/samples";

const TOPS = SAMPLE_GARMENTS.filter((g) => g.category === "top");
const BOTTOMS = SAMPLE_GARMENTS.filter((g) => g.category === "bottom");

/** The real rails with drawn clothes, so people can try the app before signing in. */
export function SampleCloset() {
  const [top, setTop] = useState<string | null>("shirt");
  const [bottom, setBottom] = useState<string | null>("trousers");
  const worn = SAMPLE_GARMENTS.filter((g) => g.id === top || g.id === bottom);
  return (
    <section aria-label="Try the sample closet">
      <div className="relative h-[36dvh] lg:h-[24rem] overflow-hidden">
        <Sunset className="absolute inset-0 h-full w-full" />
        <Figure
          wearing={worn.map((g) => g.id as SampleId)}
          label={`Drawing of a person wearing: ${worn.map((g) => g.name).join(", ")}`}
          className="absolute inset-x-0 bottom-2 mx-auto h-[94%]"
        />
      </div>
      <div className="mt-3 flex flex-col gap-3">
        <Rail label="Sample tops" garments={TOPS} emptyHanger="none" framed={false} selected={top} onSelect={setTop} />
        <Rail
          label="Sample bottoms"
          garments={BOTTOMS}
          emptyHanger="none"
          framed={false}
          selected={bottom}
          onSelect={setBottom}
        />
      </div>
      <p className="px-5 text-center">Pick other clothes to change the outfit.</p>
    </section>
  );
}

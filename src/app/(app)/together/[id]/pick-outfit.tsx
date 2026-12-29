"use client";

import { joinTogether } from "@/app/actions";
import { PickOutfit } from "@/components/pick-outfit";
import type { Garment } from "@/lib/closet";

export function JoinWith({ id, garments, picked }: { id: string; garments: Garment[]; picked: string[] }) {
  return (
    <PickOutfit
      garments={garments}
      picked={picked}
      save={picked.length ? "Wear this instead" : "Yes, I'm in, wearing this"}
      onSave={(ids) => joinTogether(id, ids)}
    />
  );
}

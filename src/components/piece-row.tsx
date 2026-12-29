import Link from "next/link";
import type { Garment } from "@/lib/closet";
import { Photo } from "./photo";

/** A piece in a list, leading to where you can edit or remove it. */
export function PieceRow({ garment: { id, name, note, imageUrl, isCutout } }: { garment: Garment }) {
  return (
    <Link href={`/clothes/${id}`} className="flex items-center gap-4 bg-panel p-2 pr-4">
      <Photo
        src={imageUrl}
        alt=""
        className={`h-16 w-14 shrink-0 ${isCutout ? "cloth object-contain" : "object-cover"}`}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name}</span>
        {note && <span className="block truncate text-sm">{note}</span>}
      </span>
      <span aria-hidden className="font-semibold underline decoration-1 underline-offset-4">
        Edit
      </span>
    </Link>
  );
}

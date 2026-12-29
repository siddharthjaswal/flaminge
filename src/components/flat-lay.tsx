import type { Category } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { Photo } from "./photo";

/** Where each kind lies, as if someone put the outfit out on the bed. */
const SPOTS: Record<Category, string> = {
  top: "left-[5%] top-[5%] h-[47%] w-[52%]",
  outerwear: "right-[4%] top-[6%] h-[42%] w-[44%]",
  bottom: "right-[7%] bottom-[4%] h-[62%] w-[42%]",
  one_piece: "left-[7%] top-[5%] h-[88%] w-[52%]",
  shoes: "left-[8%] bottom-[6%] h-[24%] w-[36%]",
};

export function FlatLay({ garments, className = "" }: { garments: Garment[]; className?: string }) {
  const layered = garments.some((g) => g.category === "outerwear");
  const onePiece = garments.some((g) => g.category === "one_piece");
  const spot = (category: Category) => {
    // With a jacket in the corner, trousers start lower. Next to a dress, shoes move to the free side.
    if (category === "bottom" && layered) return "right-[7%] bottom-[3%] h-[50%] w-[40%]";
    if (category === "shoes" && onePiece) return "right-[5%] bottom-[7%] h-[24%] w-[32%]";
    return SPOTS[category];
  };
  return (
    <div role="img" aria-label={garments.map((g) => g.name).join(", ")} className={`relative bg-panel ${className}`}>
      {garments.map((g) => (
        <Photo
          key={g.id}
          src={g.imageUrl}
          alt=""
          className={`absolute object-contain ${spot(g.category)} ${g.isCutout ? "cloth" : ""}`}
        />
      ))}
    </div>
  );
}

import type { Category } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { CategoryIcon } from "./category-icon";
import { Photo } from "./photo";

/** Where each kind lies, as if someone put the outfit out on the bed. */
const SPOTS: Record<Exclude<Category, "accessory">, string> = {
  top: "left-[5%] top-[5%] h-[47%] w-[52%]",
  outerwear: "right-[4%] top-[6%] h-[42%] w-[44%]",
  bottom: "right-[7%] bottom-[4%] h-[62%] w-[42%]",
  one_piece: "left-[7%] top-[5%] h-[88%] w-[52%]",
  shoes: "left-[8%] bottom-[6%] h-[24%] w-[36%]",
};

/** Small things go in the gaps, which are in other places around a dress or a jacket. */
const BESIDE_LEGS = ["left-[6%] top-[54%] h-[14%] w-[17%]", "left-[26%] top-[54%] h-[14%] w-[17%]"];
const CORNER = ["right-[23%] top-[5%] h-[24%] w-[17%]", "right-[4%] top-[5%] h-[24%] w-[17%]"];
const BESIDE_DRESS = ["right-[21%] top-[50%] h-[16%] w-[15%]", "right-[4%] top-[50%] h-[16%] w-[15%]"];

/** A piece without a picture shows what kind of thing it is. */
type Laid = Pick<Garment, "id" | "name" | "category" | "isCutout"> & { imageUrl: string | null };

export function FlatLay({ garments, className = "" }: { garments: Laid[]; className?: string }) {
  const layered = garments.some((g) => g.category === "outerwear");
  const onePiece = garments.some((g) => g.category === "one_piece");
  const gaps = [...(layered ? [] : CORNER), ...(onePiece ? BESIDE_DRESS : BESIDE_LEGS)];
  const extras = garments.filter((g) => g.category === "accessory").map((g) => g.id);
  const spot = ({ id, category }: Laid) => {
    if (category === "accessory") return gaps[extras.indexOf(id)] ?? "hidden";
    // With a jacket in the corner, trousers start lower. Next to a dress, shoes move to the free side.
    if (category === "bottom" && layered) return "right-[7%] bottom-[3%] h-[50%] w-[40%]";
    if (category === "shoes" && onePiece) return "right-[5%] bottom-[7%] h-[24%] w-[32%]";
    return SPOTS[category];
  };
  return (
    <div role="img" aria-label={garments.map((g) => g.name).join(", ")} className={`relative bg-panel ${className}`}>
      {garments.map((g) =>
        g.imageUrl ? (
          <Photo
            key={g.id}
            src={g.imageUrl}
            alt=""
            className={`absolute object-contain ${spot(g)} ${g.isCutout ? "cloth" : ""}`}
          />
        ) : (
          <CategoryIcon key={g.id} category={g.category} className={`absolute ${spot(g)} p-[8%] opacity-60`} />
        ),
      )}
    </div>
  );
}

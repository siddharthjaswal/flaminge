import { onShelf } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { Hanger } from "./hanger";
import { Working } from "./loaders";
import { Photo } from "./photo";

type Props = { garment: Garment; onRail?: boolean; /** On screen from the start, so load it first. */ eager?: boolean | "quietly" };

/** One piece the way it hangs in a closet: cut-out cloth over a hanger, or its photo until there is a cut-out.
 *  Goes inside `.rails`, which sets the sizes. */
export function Cloth({ garment: { category, imageUrl, isCutout, cutout, tag }, onRail, eager }: Props) {
  const steaming = cutout === "working" && !isCutout;
  if (onShelf(category)) {
    return (
      <span className="relative flex h-(--shoe) items-end justify-center">
        <Photo
          eager={eager}
          src={imageUrl}
          alt=""
          className={isCutout ? "h-full w-full object-contain object-bottom" : "h-full w-auto rounded-small bg-card object-cover p-1"}
        />
        {steaming && <Working>Steaming</Working>}
        {tag && !steaming && <Tag>{tag}</Tag>}
      </span>
    );
  }
  const clips = category === "bottom";
  const long = clips || category === "one_piece";
  return (
    <span className="relative isolate block">
      <Hanger
        onRail={onRail}
        clips={clips}
        className={`relative mx-auto w-(--hanger-width) ${clips ? "z-1" : ""} ${steaming ? "sway" : ""}`}
      />
      {isCutout ? (
        <Photo
          eager={eager}
          src={imageUrl}
          alt=""
          className={`cloth relative w-full object-contain object-top ${long ? "aspect-[5/7]" : "aspect-[5/6]"} ${clips ? "mt-[calc(var(--hanger-width)*-0.15)]" : "mt-[calc(var(--hanger-width)*-0.375)]"}`}
        />
      ) : (
        <Photo eager={eager} src={imageUrl} alt="" className="relative -mt-1 aspect-[4/5] w-full rounded-small bg-card object-cover p-1.5" />
      )}
      {steaming && <Working>Steaming</Working>}
      {tag && !steaming && <Tag>{tag}</Tag>}
    </span>
  );
}

function Tag({ children }: { children: string }) {
  return (
    <span className="absolute inset-x-0 bottom-3 mx-auto w-fit max-w-full truncate rounded-pill bg-pick px-3 py-1 text-sm font-semibold text-on-pick">
      {children}
    </span>
  );
}

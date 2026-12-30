import Link from "next/link";
import { FlatLay } from "@/components/flat-lay";
import type { Garment } from "@/lib/closet";
import { occasionName } from "@/lib/occasions";
import type { Way } from "@/lib/style/picks";

type Shown = Way & { garments: Garment[]; href: string };

/** One piece, worn a few ways with what they already have. */
export function Ways({ ways }: { ways: Shown[] }) {
  return (
    <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:gap-x-6">
      {ways.map((way, i) => (
        <li key={way.ids.join()} className={i === 2 ? "hidden sm:block" : ""}>
          <WayCard way={way} />
        </li>
      ))}
    </ul>
  );
}

function WayCard({ way }: { way: Shown }) {
  return (
    <Link href={way.href} className="block">
      <FlatLay garments={way.garments} className="aspect-[4/5] w-full" />
      <span className="mt-3 block text-lg leading-snug font-semibold">{occasionName(way.occasion)}</span>
      <span className="mt-1 block text-sm">{way.garments.map((g) => g.name).join(", ")}</span>
      <span className="mt-1 block text-sm font-semibold underline decoration-1 underline-offset-4">Style it</span>
    </Link>
  );
}

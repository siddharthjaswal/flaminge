import type { Metadata } from "next";
import { Suspense } from "react";
import { screenTitle } from "@/components/button";
import { KeepChecking } from "@/components/keep-checking";
import { Loading } from "@/components/logo";
import { BackdropSwitch } from "@/components/scene";
import { requireSession } from "@/lib/auth";
import { adviseSize } from "@/lib/style/sizes";
import { nearlyOwned } from "@/lib/style/gaps";
import { goesWith } from "@/lib/style/picks";
import { AddWish } from "./add-wish";
import { Missing } from "./missing";
import { WishCard, type Tried } from "./wish-card";

export const metadata: Metadata = { title: "Wishlist" };
// Try-ons started here finish after the response is sent, within this limit.
export const maxDuration = 120;

export default function WishlistPage() {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-7xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Getting your wishlist" />}>
        <Wishlist />
      </Suspense>
    </div>
  );
}

async function Wishlist() {
  const { closet } = await requireSession();
  const [wishes, owned, looks, body, all, shopsFor, sizes, measured] = await Promise.all([
    closet.wishes(),
    closet.garments(),
    closet.looks(),
    closet.body(),
    closet.stylePieces(),
    closet.mostlyFor(),
    closet.ownedSizes(),
    closet.measured(),
  ]);

  // The try-on of a wish by itself, on the photo they use now.
  const tried = (id: string): Tried | null => {
    const look = looks.find((l) => l.garments.length === 1 && l.garments[0].id === id && body && l.madeAt >= body.since);
    return look ? { id: look.id, state: look.state, imageUrl: look.imageUrl, isCutout: look.isCutout } : null;
  };
  const pieces = all.filter((p) => !p.wished);
  const partners = (id: string) => {
    const wish = all.find((p) => p.id === id);
    return wish ? goesWith(pieces, wish) : 0;
  };
  const twin = (id: string) => {
    const wish = all.find((p) => p.id === id);
    const own = wish && nearlyOwned(pieces.filter((p) => !p.borrowed), wish);
    return own ? { id: own.id, name: own.name } : null;
  };
  const cards = wishes.map((wish) => ({ wish, look: tried(wish.id) }));

  return (
    <>
      {cards.some(({ look }) => look?.state === "working") && <KeepChecking />}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-14">
        <div>
          <h1 className={screenTitle}>Wishlist</h1>
          <p className="mt-2 text-lg text-balance">Paste a link from any shop, then see it on you before you buy it.</p>
        </div>
        <AddWish />
      </div>

      {cards.some(({ look }) => look?.isCutout) && <BackdropSwitch className="mt-6 sm:w-80" />}
      {cards.length > 0 && (
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
          {cards.map(({ wish, look }) => (
            <li key={wish.id}>
              <WishCard wish={wish} look={look} hasPhoto={Boolean(body)} hasClothes={owned.length > 0} advice={adviseSize(wish, sizes, measured)} partners={partners(wish.id)} twin={twin(wish.id)} />
            </li>
          ))}
        </ul>
      )}

      {/* With next to nothing hung up, everything is missing. */}
      {pieces.length > 2 && <Missing pieces={pieces} garments={owned} shopsFor={shopsFor ?? "both"} />}
    </>
  );
}

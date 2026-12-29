import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { Cloth } from "@/components/cloth";
import { KeepChecking } from "@/components/keep-checking";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { onShelf } from "@/lib/categories";
import { env } from "@/lib/env";
import { isUuid } from "@/lib/uuid";
import { learn } from "@/lib/style/taste";
import { waysToWear } from "@/lib/style/picks";
import { EditForm } from "./edit-form";
import { Ways } from "./ways";

export const metadata: Metadata = { title: "Edit piece" };
export const maxDuration = 120;

export default function ClothesPage({ params }: PageProps<"/clothes/[id]">) {
  return (
    <Suspense fallback={<Loading label="Getting it off the rail" />}>
      <Piece params={params} />
    </Suspense>
  );
}

async function Piece({ params }: Pick<PageProps<"/clothes/[id]">, "params">) {
  const { id } = await params;
  const { closet } = await requireSession();
  const garment = isUuid(id) ? await closet.garment(id) : null;
  if (!garment) notFound();
  const { details, canRetry, isBorrowed, ...shown } = garment;
  const loan = isBorrowed ? (await closet.loans()).find((l) => l.garmentId === id) : null;
  const [pieces, owned, body, opinions] = await Promise.all([
    closet.stylePieces(),
    closet.garments(),
    closet.body(),
    closet.opinions(),
  ]);
  const around = [...owned.filter((g) => g.id !== id), { ...shown, imageUrl: shown.thumbUrl }];
  const ways = waysToWear(pieces.filter((p) => !p.wished || p.id === id), id, 3, learn(pieces, opinions)).map((way) => ({
    ...way,
    garments: way.ids.flatMap((each) => around.find((g) => g.id === each) ?? []),
    href: `/?${garment.wished ? `try=${id}&` : ""}wear=${way.ids.join()}`,
  }));
  return (
    <>
    <div className="mx-auto mt-6 grid w-full max-w-5xl grid-cols-1 gap-8 px-5 lg:mt-8 lg:grid-cols-2 lg:gap-14 lg:px-8">
      {garment.cutout === "working" && <KeepChecking />}
      <div className="rails relative flex items-start justify-center self-start overflow-hidden bg-panel pt-6 pb-8 [--hanger-width:8rem] [--shoe:12rem]">
        {!onShelf(garment.category) && <div aria-hidden className="absolute inset-x-0 top-[1.9rem] h-[0.4rem] bg-rail" />}
        <div className="w-48 lg:w-72">
          <Cloth garment={shown} onRail eager />
        </div>
      </div>
      {isBorrowed ? (
        <div>
          <h1 className={screenTitle}>{garment.name}</h1>
          <p className="mt-2 text-lg">
            {loan?.state === "lent" ? `This is ${loan.other}’s. You have it on loan.` : "This is a friend’s piece you tried on."}
          </p>
          <Link href="/borrowing" className={`${quietButton} mt-3 inline-flex items-center`}>
            See what you&rsquo;ve borrowed
          </Link>
        </div>
      ) : (
      <EditForm
        key={id}
        id={id}
        details={details}
        cutout={garment.cutout}
        isCutout={garment.isCutout}
        wished={garment.wished}
        canRetry={canRetry && Boolean(env.geminiApiKey)}
      />
      )}
    </div>
    {ways.length > 0 && (
      <section id="ways" className="mx-auto mt-14 scroll-mt-4 w-full max-w-5xl px-5 lg:px-8">
        <h2 className="text-3xl font-semibold">{garment.wished ? "What you’d wear it with" : "Ways to wear it"}</h2>
        <Ways ways={ways} bodyUrl={body?.isCutout ? body.imageUrl : null} />
      </section>
    )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { Cloth } from "@/components/cloth";
import { FriendLooks } from "@/components/friend-looks";
import { Loading } from "@/components/logo";
import { Photo } from "@/components/photo";
import { requireSession } from "@/lib/auth";
import { CATEGORIES, onShelf } from "@/lib/categories";
import type { Garment } from "@/lib/closet";
import { isUuid } from "@/lib/uuid";
import { FriendKindPicker } from "./friend-kind";
import { StopSharing } from "./stop-sharing";

export const metadata: Metadata = { title: "Shared closet" };

export default function FriendPage({ params }: PageProps<"/people/[id]">) {
  return (
    <div className="mx-auto mt-6 w-full max-w-7xl flex-1 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Opening their closet" />}>
        <FriendCloset params={params} />
      </Suspense>
    </div>
  );
}

async function FriendCloset({ params }: Pick<PageProps<"/people/[id]">, "params">) {
  const { id } = await params;
  const { closet } = await requireSession();
  const [friend, looks] = isUuid(id) ? await Promise.all([closet.friendCloset(id), closet.friendLooks(id)]) : [null, []];
  if (!friend) notFound();
  const { name, kind, garments, wishes } = friend;
  const rails = CATEGORIES.map((c) => ({ ...c, pieces: garments.filter((g) => g.category === c.value) })).filter(
    (c) => c.pieces.length,
  );

  return (
    <>
      <header className="flex flex-wrap items-baseline justify-between gap-x-8 px-5 lg:px-0">
        <h1 className={screenTitle}>{name}&rsquo;s closet</h1>
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-4">
          Back to yours
        </Link>
      </header>

      <p className="px-5 lg:px-0">
        <Link href={`/together/new?with=${id}`} className={`${quietButton} inline-flex items-center`}>
          Make a look together
        </Link>
      </p>

      {looks.length > 0 && (
        <section className="mt-6 mb-12 px-5 lg:px-0">
          <h2 className="text-3xl font-semibold">{name}&rsquo;s looks</h2>
          <FriendLooks looks={looks} />
        </section>
      )}

      {rails.length ? (
        <div className="mt-6 flex flex-col gap-6">
          {rails.map(({ value, plural, pieces }) => (
            <HangingRow key={value} label={plural} pieces={pieces} />
          ))}
        </div>
      ) : (
        <p className="mt-4 px-5 text-lg lg:px-0">{name} hasn&rsquo;t hung anything up yet.</p>
      )}

      <section className="mt-12 px-5 lg:px-0">
        <h2 className="text-3xl font-semibold">{name}&rsquo;s wishlist</h2>
        {wishes.length ? (
          <>
            <p className="mt-2">{kind === "partner" ? "Gift ideas, straight from the source." : "In case you need a gift."}</p>
            <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-6">
              {wishes.map((wish) => (
                <li key={wish.id}>
                  <Photo src={wish.imageUrl} alt="" className="aspect-[3/4] w-full bg-card object-contain p-2" />
                  <h3 className="mt-3 line-clamp-2 leading-snug font-semibold">{wish.name}</h3>
                  <p className="text-sm">{[wish.brand, wish.price].filter(Boolean).join(", ")}</p>
                  {wish.sourceUrl && (
                    <a
                      href={wish.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center underline decoration-1 underline-offset-4"
                    >
                      Open in shop
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2">Nothing on it yet.</p>
        )}
      </section>

      <div className="mt-14 flex flex-col items-start gap-8 px-5 lg:px-0">
        <FriendKindPicker id={id} name={name} kind={kind} />
        <StopSharing id={id} name={name} />
      </div>
    </>
  );
}

/** A rail to look at, not to pick from. */
function HangingRow({ label, pieces }: { label: string; pieces: Garment[] }) {
  const shelf = onShelf(pieces[0].category);
  return (
    <section aria-label={label} className="rails">
      <h2 className="px-5 text-lg font-semibold lg:px-0">{label}</h2>
      <div className="relative mt-1">
        <div
          aria-hidden
          className={`absolute inset-x-0 h-1 bg-rail ${shelf ? "top-[calc(0.5rem+var(--shoe))]" : "top-3"}`}
        />
        <ul className="relative flex items-start overflow-x-auto px-3 pt-2 pb-3 lg:px-0">
          {pieces.map((g, i) => (
            <li key={g.id} className="w-(--slot) shrink-0 px-2 text-center text-sm">
              <Cloth garment={g} onRail eager={i < 8} />
              <span className="mt-3 block truncate font-semibold">{g.name}</span>
              {g.note && <span className="block truncate">{g.note}</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

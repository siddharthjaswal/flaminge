import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { FriendLooks } from "@/components/friend-looks";
import { Loading } from "@/components/logo";
import { Photo } from "@/components/photo";
import { requireSession } from "@/lib/auth";
import { CATEGORIES } from "@/lib/categories";
import { isUuid } from "@/lib/uuid";
import { FriendKindPicker } from "./friend-kind";
import { FriendRail } from "./friend-rail";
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
  if (!isUuid(id)) notFound();
  const [friend, looks, body] = await Promise.all([closet.friendCloset(id), closet.friendLooks(id), closet.body()]);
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
      {garments.length > 0 && <p className="mt-1 px-5 lg:px-0">Tap a piece to see it on you, or to borrow it.</p>}

      {looks.length > 0 && (
        <section className="mt-6 mb-12 px-5 lg:px-0">
          <h2 className="text-3xl font-semibold">{name}&rsquo;s looks</h2>
          <FriendLooks looks={looks} />
        </section>
      )}

      {rails.length ? (
        <div className="mt-6 flex flex-col gap-6">
          {rails.map(({ value, plural, pieces }) => (
            <FriendRail key={value} friend={{ id, name }} label={plural} pieces={pieces} hasPhoto={Boolean(body)} />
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

import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { isCategory } from "@/lib/categories";
import { firstLink } from "@/lib/import/product-page";
import { AddForm } from "./add-form";

export const metadata: Metadata = { title: "Add clothes" };

export default function AddPage({ searchParams }: PageProps<"/add">) {
  return (
    <Suspense fallback={<Loading label="Getting ready" />}>
      <SharedLink searchParams={searchParams} />
    </Suspense>
  );
}

/** Links shared from other Android apps arrive as query parameters. */
async function SharedLink({ searchParams }: Pick<PageProps<"/add">, "searchParams">) {
  const { closet } = await requireSession();
  const [{ url, text, kind, want }, owned, measured] = await Promise.all([
    searchParams,
    closet.ownedSizes(),
    closet.measured(),
  ]);
  const sharedUrl = firstLink([url].flat()[0], [text].flat()[0]);
  // Something shared from a shop's app is usually something they want, not something they have.
  return <AddForm sharedUrl={sharedUrl} kind={isCategory(kind) ? kind : null} wanted={Boolean(want || sharedUrl)} owned={owned} measured={measured} />;
}

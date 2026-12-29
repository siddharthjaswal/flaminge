import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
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
  await requireSession();
  const { url, text } = await searchParams;
  return <AddForm sharedUrl={firstLink([url].flat()[0], [text].flat()[0])} />;
}

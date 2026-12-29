import type { Metadata } from "next";
import { Suspense } from "react";
import { HangerLoading } from "@/components/hanger";
import { firstLink } from "@/lib/import/product-page";
import { AddForm } from "./add-form";

export const metadata: Metadata = { title: "Add clothes" };

export default function AddPage({ searchParams }: PageProps<"/add">) {
  return (
    <div className="mx-auto mt-6 w-full max-w-md px-5">
      <h1 className="font-display text-4xl">Add clothes</h1>
      <Suspense fallback={<HangerLoading label="Getting ready" />}>
        <SharedLink searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Links shared from other Android apps arrive as query parameters. */
async function SharedLink({ searchParams }: Pick<PageProps<"/add">, "searchParams">) {
  const { url, text } = await searchParams;
  return <AddForm sharedUrl={firstLink([url].flat()[0], [text].flat()[0])} />;
}

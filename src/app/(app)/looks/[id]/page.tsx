import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { Photo } from "@/components/photo";
import { requireSession } from "@/lib/auth";
import { KeepChecking, TryAgain } from "./status";

export const metadata: Metadata = { title: "Look" };
export const maxDuration = 120;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export default function LookPage({ params }: PageProps<"/looks/[id]">) {
  return (
    <div className="mx-auto mt-4 flex w-full max-w-md flex-1 flex-col px-5">
      <Suspense fallback={<Loading label="Opening your look" />}>
        <LookDetail params={params} />
      </Suspense>
    </div>
  );
}

async function LookDetail({ params }: Pick<PageProps<"/looks/[id]">, "params">) {
  const { id } = await params;
  const { closet } = await requireSession();
  const look = UUID.test(id) ? (await closet.looks(id))[0] : undefined;
  if (!look) notFound();

  if (look.state === "working") {
    return (
      <>
        <KeepChecking />
        <Loading label="Getting dressed. This can take up to a minute." />
      </>
    );
  }

  return (
    <>
      {look.state === "done" && look.imageUrl ? (
        <div className="bg-card p-2">
          <Photo
            src={look.imageUrl}
            alt={`You wearing ${look.garments.map((g) => g.name).join(" and ")}`}
            className="w-full"
          />
        </div>
      ) : (
        <div className="mt-8">
          <h1 className={screenTitle}>That look didn&rsquo;t work</h1>
          <p className="mt-3 mb-6 text-lg">{look.error ?? "It took too long to finish."}</p>
          {look.garments.length > 0 && <TryAgain garmentIds={look.garments.map((g) => g.id)} />}
        </div>
      )}

      {look.state === "done" && (
        <p className="mt-4">
          {look.isSample
            ? "This is a sample layout, not a real try-on. Add a Gemini API key to see the clothes on you."
            : "Made with AI. It shows the style, not how the size will fit."}
        </p>
      )}
      <ul className="mt-6 flex flex-col gap-1">
        {look.garments.map((g) => (
          <li key={g.id} className="flex items-center gap-4 bg-panel p-2">
            <Photo src={g.imageUrl} alt="" className="h-16 w-13 object-cover" />
            <span className="min-w-0 truncate">{g.name}</span>
          </li>
        ))}
      </ul>
      <Link href="/" className={`${quietButton} mt-6 flex items-center`}>
        Try another outfit
      </Link>
    </>
  );
}

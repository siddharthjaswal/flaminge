import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { StartForm } from "./start-form";

export const metadata: Metadata = { title: "A look together" };

export default function NewTogetherPage({ searchParams }: PageProps<"/together/new">) {
  return (
    <div className="mx-auto mt-6 w-full max-w-xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>A look together</h1>
      <Suspense fallback={<Loading label="Finding your people" />}>
        <Start searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Start({ searchParams }: Pick<PageProps<"/together/new">, "searchParams">) {
  const { closet } = await requireSession();
  const [friends, { with: chosen }] = await Promise.all([closet.friends(), searchParams]);
  if (friends.length) return <StartForm friends={friends} chosen={String(chosen ?? "")} />;
  return (
    <>
      <p className="mt-3 mb-8 text-lg">You need someone to do it with. Share closets with a bestie first.</p>
      <Link href="/people" className={primaryButton}>
        Invite a bestie
      </Link>
    </>
  );
}

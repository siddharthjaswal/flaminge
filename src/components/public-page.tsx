import type { ReactNode } from "react";
import { screenTitle } from "./button";
import { PublicHeader } from "./public-header";

/** A page of plain words anyone can open, signed in or not: privacy, terms and refunds. */
export function PublicPage({ title, changed, children }: { title: string; changed: string; children: ReactNode }) {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto mt-8 w-full max-w-2xl flex-1 px-5 pb-16 lg:mt-12">
        <h1 className={screenTitle}>{title}</h1>
        <p className="mt-2">Last changed on {changed}.</p>
        {children}
      </main>
    </>
  );
}

export const list = "flex list-disc flex-col gap-2 pl-5";

export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 flex flex-col gap-3 text-lg">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

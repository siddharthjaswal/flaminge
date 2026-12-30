"use client";

import Link from "next/link";
import { useEffect, useState, ViewTransition, type ReactNode } from "react";
import { Loading } from "./logo";
import { Scene } from "./scene";

type Tapped = { id: string; src: string; isCutout: boolean };
/** The card that was just tapped. Its picture is here already, so the page can open with it while the rest is fetched. */
let tapped: Tapped | null = null;

/** Two pictures of one look, on two pages, share a name. The browser grows one into the other. */
export function LookPicture({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ViewTransition name={`look-${id}`} share="look" default="none">
      {children}
    </ViewTransition>
  );
}

/** Opens a look, with its picture growing into the page. */
export function LookLink({ look, href, className, children }: { look: Tapped | null; href: string; className?: string; children: ReactNode }) {
  return (
    <Link href={href} onNavigate={() => void (tapped = look)} className={className}>
      {children}
    </Link>
  );
}

/** What a look's page shows until the look is there. */
export function LookOpening() {
  const [look] = useState(tapped);
  useEffect(
    () => () => {
      tapped = null; // The next one may be opened from somewhere without a card.
    },
    [],
  );
  if (!look) return <Loading label="Opening your look" />;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
      <LookPicture id={look.id}>
        <Scene src={look.src} alt="" isCutout={look.isCutout} className="h-[54dvh] w-full lg:h-[calc(100dvh-20rem)] lg:min-h-100" />
      </LookPicture>
      <p role="status" className="sr-only">
        Opening your look
      </p>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const LINKS = [
  { href: "/", label: "Closet" },
  { href: "/add", label: "Add" },
  { href: "/looks", label: "Looks" },
  { href: "/you", label: "You" },
];

export function Nav() {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 bg-ink pb-[env(safe-area-inset-bottom)] text-white">
      <Suspense fallback={<Links pathname="" />}>
        <CurrentLinks />
      </Suspense>
    </nav>
  );
}

function CurrentLinks() {
  return <Links pathname={usePathname()} />;
}

function Links({ pathname }: { pathname: string }) {
  return (
    <ul className="mx-auto flex max-w-md">
      {LINKS.map(({ href, label }) => {
        const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <li key={href} className="flex-1">
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className="flex h-14 items-center justify-center text-lg -outline-offset-4 focus-visible:outline-butter aria-[current=page]:font-bold aria-[current=page]:text-butter"
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

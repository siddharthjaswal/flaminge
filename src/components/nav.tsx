"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const LINKS = [
  { href: "/", label: "Closet" },
  { href: "/ideas", label: "Ideas" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/looks", label: "Looks" },
  { href: "/you", label: "You" },
];

/** Tabs along the bottom on phones, links in the header on wide screens. */
export function Nav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:p-0"
    >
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
    <ul className="mx-auto flex max-w-md lg:gap-2">
      {LINKS.map(({ href, label }) => {
        const current =
          href === "/"
            ? pathname === "/" || pathname.startsWith("/clothes")
            : pathname.startsWith(href) || (href === "/you" && /^\/(people|join)/.test(pathname));
        return (
          <li key={href} className="flex-1 lg:flex-none">
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className="flex h-14 items-center lg:h-11 lg:px-4 lg:text-lg justify-center -outline-offset-4 aria-[current=page]:font-semibold aria-[current=page]:text-title"
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

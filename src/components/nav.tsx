"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

const LINKS = [
  { href: "/", label: "Closet" },
  { href: "/ideas", label: "Ideas" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/looks", label: "Looks" },
  { href: "/you", label: "You" },
];

/** Tabs along the bottom on phones, links in the header on wide screens. `children` go after the usual ones. */
export function Nav({ children }: { children?: ReactNode }) {
  return (
    <nav
      aria-label="Main"
      className="tabs rounded-none fixed inset-x-0 bottom-0 z-10 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:p-0"
    >
      <ul className="mx-auto flex max-w-md lg:max-w-none lg:gap-2">
        {LINKS.map((link) => (
          <Tab key={link.href} {...link} />
        ))}
        {children}
      </ul>
    </nav>
  );
}

type TabProps = { href: string; label: string };

export function Tab(props: TabProps) {
  return (
    <Suspense fallback={<TabLink {...props} pathname="" />}>
      <CurrentTab {...props} />
    </Suspense>
  );
}

function CurrentTab(props: TabProps) {
  return <TabLink {...props} pathname={usePathname()} />;
}

function TabLink({ href, label, pathname }: TabProps & { pathname: string }) {
  const current =
    href === "/"
      ? pathname === "/" || /^\/(clothes|diary)/.test(pathname)
      : pathname.startsWith(href) || (href === "/ideas" && pathname.startsWith("/packing")) || (href === "/looks" && /^\/(together|events)/.test(pathname)) || (href === "/you" && /^\/(people|join|borrowing)/.test(pathname));
  return (
    <li className="flex-1 lg:flex-none">
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className="flex h-14 items-center lg:h-11 lg:px-4 lg:text-lg justify-center -outline-offset-4 aria-[current=page]:font-semibold aria-[current=page]:text-title"
      >
        {label}
      </Link>
    </li>
  );
}

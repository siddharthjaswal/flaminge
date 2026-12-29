import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { Nav, Tab } from "@/components/nav";
import { APP_NAME } from "@/lib/app";
import { currentSession } from "@/lib/auth";

/** Everything behind sign-in: the header, the page and the tabs. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 logo-text font-display text-(length:--logo-size) leading-tight text-title">
          <Logo className="size-10" />
          {APP_NAME}
        </Link>
        <div className="flex items-center gap-4">
          <Nav>
            <Suspense fallback={null}>
              <AdminTab />
            </Suspense>
          </Nav>
          <Link
            href="/add"
            className="flex min-h-11 items-center gap-1.5 rounded-pill bg-accent pr-5 pl-4 font-semibold text-on-accent"
          >
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Add
          </Link>
        </div>
      </header>
      <main className="flex flex-1 flex-col pb-28 lg:pb-10">{children}</main>
    </>
  );
}

async function AdminTab() {
  return (await currentSession())?.isAdmin ? <Tab href="/stats" label="Stats" /> : null;
}

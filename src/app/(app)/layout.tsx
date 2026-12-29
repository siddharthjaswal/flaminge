import Link from "next/link";
import { Logo } from "@/components/logo";
import { Nav } from "@/components/nav";
import { APP_NAME } from "@/lib/app";

/** Everything behind sign-in: the header, the page and the tabs. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 font-display text-4xl text-title">
          <Logo className="size-10" />
          {APP_NAME}
        </Link>
        <Nav />
      </header>
      <main className="flex flex-1 flex-col pb-28 lg:pb-10">{children}</main>
    </>
  );
}

import Link from "next/link";
import { APP_NAME } from "@/lib/app";
import { Logo } from "./logo";

/** For pages anyone can open, signed in or not. */
export function PublicHeader() {
  return (
    <header className="mx-auto w-full max-w-5xl px-5 pt-[max(1rem,env(safe-area-inset-top))] lg:px-8">
      <Link
        href="/welcome"
        className="logo-text inline-flex items-center gap-2.5 font-display text-(length:--logo-size) leading-tight text-title"
      >
        <Logo className="size-10" />
        {APP_NAME}
      </Link>
    </header>
  );
}

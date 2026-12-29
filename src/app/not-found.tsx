import Link from "next/link";
import { primaryButton } from "@/components/button";
import { DeadEnd } from "@/components/dead-end";
import { PublicHeader } from "@/components/public-header";
import { APP_NAME } from "@/lib/app";

/** For links that go nowhere, and for looks that aren't shared any more. */
export default function NotFound() {
  return (
    <>
      <PublicHeader />
      <main className="flex flex-1 flex-col pb-10">
        <DeadEnd title="Nothing hanging here">
          <p className="mt-3 mb-8 text-lg text-balance">The link is wrong, or whoever shared it has switched it off.</p>
          <Link href="/" className={primaryButton}>
            Go to {APP_NAME}
          </Link>
        </DeadEnd>
      </main>
    </>
  );
}

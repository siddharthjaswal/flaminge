import Link from "next/link";
import { primaryButton } from "@/components/button";
import { DeadEnd } from "@/components/dead-end";

export default function NotFound() {
  return (
    <DeadEnd title="Nothing hanging here">
      <p className="mt-3 mb-8 text-lg text-balance">It may have been removed, or the link is wrong.</p>
      <Link href="/" className={primaryButton}>
        Go to your closet
      </Link>
    </DeadEnd>
  );
}

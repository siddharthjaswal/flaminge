import Link from "next/link";

const PLACES = [
  { href: "/diary", name: "Diary", about: "What you wore, and a week planned in one tap", icon: "M4 6.5h16V20H4ZM4 10.5h16M8.5 3.5v4M15.5 3.5v4" },
  { href: "/packing", name: "Pack a suitcase", about: "Pick clothes, keep the looks you like, tick them off", icon: "M4 8h16v11H4ZM9 8V5h6v3M8.5 8v11M15.5 8v11" },
  { href: "/events", name: "Events", about: "Plan a wedding or a trip with friends", icon: "M12 4.5 14.2 9l5 .7-3.6 3.5.8 5-4.4-2.3-4.4 2.3.8-5L4.8 9.7l5-.7Z" },
  { href: "/together", name: "Looks together", about: "You and your friends in one picture", icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.5 19c0-3.3 2.3-5.5 5.5-5.5s5.5 2.2 5.5 5.5M15.5 5.5a3 3 0 0 1 0 5.3M17 14c2.2.6 3.5 2.4 3.5 5" },
  { href: "/borrowing", name: "Borrowing", about: "What you've lent, and what's due back", icon: "M4 9h13l-3.5-3.5M20 15H7l3.5 3.5" },
] as const;

/** Ways into the parts that have no tab of their own. */
export function PlanLinks({ only, className = "" }: { only?: (typeof PLACES)[number]["href"][]; className?: string }) {
  return (
    <ul className={`grid gap-1 ${className}`}>
      {PLACES.filter((p) => !only || only.includes(p.href)).map(({ href, name, about, icon }) => (
        <li key={href}>
          <Link href={href} className="flex h-full items-center gap-4 bg-panel px-4 py-3">
            <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={icon} />
            </svg>
            <span className="min-w-0">
              <span className="block font-semibold">{name}</span>
              <span className="block text-sm">{about}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

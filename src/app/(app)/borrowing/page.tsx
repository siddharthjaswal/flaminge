import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { EmptyRail } from "@/components/empty-rail";
import { Loading } from "@/components/logo";
import { Photo } from "@/components/photo";
import { requireSession } from "@/lib/auth";
import type { Loan } from "@/lib/closet";
import { EndLoan, Lend } from "./buttons";

export const metadata: Metadata = { title: "Borrowing" };

export default function BorrowingPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-5xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Borrowing</h1>
      <Suspense fallback={<Loading label="Seeing who has what" />}>
        <Loans />
      </Suspense>
    </div>
  );
}

const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const by = ({ until }: Loan) => until && DAY.format(new Date(`${until}T12:00:00Z`));

async function Loans() {
  const { closet } = await requireSession();
  const [loans, friends] = await Promise.all([closet.loans(), closet.friends()]);
  const groups: [string, Loan[], (loan: Loan) => string][] = [
    ["Asked of you", loans.filter((l) => l.isMine && l.state === "asked"), (l) => `${l.other} would like it${l.until ? ` until ${by(l)}` : ""}`],
    ["You have", loans.filter((l) => !l.isMine && l.state === "lent"), (l) => `${l.other}’s${l.until ? `, due back ${by(l)}` : ""}`],
    ["Lent out", loans.filter((l) => l.isMine && l.state === "lent"), (l) => `With ${l.other}${l.until ? ` until ${by(l)}` : ""}`],
    ["Waiting for a yes", loans.filter((l) => !l.isMine && l.state === "asked"), (l) => `You asked ${l.other}`],
  ];
  if (!loans.length)
    return (
      <EmptyRail>
        <p className="text-lg">
          Nothing&rsquo;s out at the moment. Open a friend&rsquo;s closet and tap a piece to see it on you, or to ask for it.
        </p>
        {friends.length > 0 ? (
          <ul className="mt-5 flex flex-wrap gap-2">
            {friends.map((f) => (
              <li key={f.id}>
                <Link href={`/people/${f.id}`} className="flex min-h-12 items-center rounded-pill bg-panel px-5 font-semibold">
                  {f.name}&rsquo;s closet
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Link href="/people" className={`${quietButton} mt-3 inline-flex items-center`}>
            Invite a bestie
          </Link>
        )}
      </EmptyRail>
    );
  return groups.map(([title, those, line]) =>
    those.length ? (
      <section key={title} className="mt-8">
        <h2 className="text-xl font-semibold">{title}</h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {those.map((loan) => (
            <li key={loan.id} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-4 bg-panel p-4">
              <Photo src={loan.imageUrl} alt="" className="aspect-[4/5] w-full object-contain" />
              <div>
                <p className="text-lg leading-snug font-semibold">{loan.name}</p>
                <p>{line(loan)}</p>
                {loan.isMine && loan.state === "asked" ? (
                  <Lend id={loan.id} />
                ) : (
                  <EndLoan id={loan.id}>
                    {loan.state === "asked" ? "Never mind" : loan.isMine ? "It’s back" : "I gave it back"}
                  </EndLoan>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    ) : null,
  );
}

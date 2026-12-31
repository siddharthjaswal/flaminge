import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireAdmin } from "@/lib/auth";
import type { Overview } from "@/lib/monitor";
import { inRupees } from "@/lib/packs";
import { DayBars } from "./day-bars";

export const metadata: Metadata = { title: "Stats" };

/** What one AI picture costs on average, in dollars, with the photos it reads and the thinking it does. */
const PICTURE = 0.053;

const MOMENT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});
const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const dollars = (n: number) => (n && n < 0.01 ? "under $0.01" : `$${n.toFixed(2)}`);
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

export default function StatsPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-7xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Stats</h1>
      <Suspense fallback={<Loading label="Adding it all up" />}>
        <Stats />
      </Suspense>
    </div>
  );
}

async function Stats() {
  const { overview } = await requireAdmin();
  const stats = await overview();
  const { pictures } = stats;
  return (
    <>
      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="People" value={stats.people.length} note={`${stats.activeThisWeek} here in the last 7 days`} />
        <Figure
          label="Looks made"
          value={stats.looks}
          note={`${stats.viewSets} ${stats.viewSets === 1 ? "set" : "sets"} of extra views`}
        />
        <Figure
          label="AI pictures"
          value={pictures.used}
          note={`${pictures.limit === null ? "No limit" : `of ${pictures.limit} ever`}. Today ${pictures.today} of ${pictures.todayLimit}.`}
          share={pictures.limit ? pictures.used / pictures.limit : undefined}
        />
        <Figure
          label="Spent on pictures"
          value={`$${(pictures.used * PICTURE).toFixed(2)}`}
          note={pictures.limit === null ? "At most, roughly" : `At most, roughly, of $${(pictures.limit * PICTURE).toFixed(2)}`}
          share={pictures.limit ? pictures.used / pictures.limit : undefined}
        />
      </dl>

      <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
        <Section title="How far people get">
          <Funnel steps={stats.funnel} />
        </Section>
        <Section title="Last 14 days">
          <DayBars
            title="AI pictures each day"
            unit={["picture", "pictures"]}
            days={stats.perDay.map((d) => ({ day: d.day, n: d.pictures }))}
          />
          <DayBars
            title="People each day"
            unit={["person", "people"]}
            days={stats.perDay.map((d) => ({ day: d.day, n: d.people }))}
          />
        </Section>
      </div>

      {stats.sold.packs > 0 && (
        <Section title="Packs sold">
          <p className="bg-panel p-4">
            {stats.sold.packs} {stats.sold.packs === 1 ? "pack" : "packs"} for {inRupees(stats.sold.rupees)}, before
            Razorpay&rsquo;s fee. They hold {stats.sold.pictures} pictures, which aren&rsquo;t in the numbers above.
          </p>
        </Section>
      )}

      <Section title="What went wrong">
        <Problems problems={stats.problems} />
      </Section>
      <Section title="What the AI costs">
        <Costs calls={stats.calls} since={stats.measuredSince} />
      </Section>
      <Section title="People">
        <People everyone={stats.people} />
      </Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12 min-w-0">
      <h2 className="mb-4 text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Figure({ label, value, note, share }: { label: string; value: string | number; note: string; share?: number }) {
  return (
    <div className="flex flex-col bg-panel p-4">
      <dt>{label}</dt>
      <dd className="mt-1 text-4xl font-semibold">{value}</dd>
      <dd className="mt-1 text-sm">{note}</dd>
      {share !== undefined && (
        <dd aria-hidden className="mt-auto pt-3">
          <div className="h-1.5 bg-ground">
            <div className="h-full bg-title" style={{ width: `${Math.min(100, share * 100)}%` }} />
          </div>
        </dd>
      )}
    </div>
  );
}

function Funnel({ steps }: { steps: Overview["funnel"] }) {
  const top = Math.max(1, steps[0].n);
  return (
    <ol className="flex flex-col gap-3 bg-panel p-4">
      {steps.map(({ label, n }, i) => {
        const before = steps[i - 1]?.n;
        return (
          <li key={label}>
            <div className="flex justify-between gap-3">
              <span>{label}</span>
              <span>
                <span className="font-semibold">{n}</span>
                {before ? <span className="text-sm"> ({Math.round((n / before) * 100)}% went on)</span> : null}
              </span>
            </div>
            <div aria-hidden className="mt-1 h-4 bg-ground">
              <div className="h-full rounded-r-sm bg-title" style={{ width: `${(n / top) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Problems({ problems }: { problems: Overview["problems"] }) {
  if (!problems.length) return <p className="bg-panel p-4">No errors noted. They stay here for 90 days.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {problems.map((p) => (
        <li key={`${p.place} ${p.message}`} className="bg-panel p-4">
          <p className="flex flex-wrap justify-between gap-x-4">
            <span className="font-semibold">{p.place}</span>
            <span className="text-sm">
              {p.n === 1 ? "Once" : `${p.n} times`}
              {p.people > 0 && `, ${people(p.people)}`}, last on {MOMENT.format(p.last)}
            </span>
          </p>
          <p className="mt-1 text-sm break-words">{p.message}</p>
        </li>
      ))}
    </ul>
  );
}

const cell = "px-4 py-3 text-right whitespace-nowrap first:text-left";

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto bg-panel">
      <table className="w-full tabular-nums">
        <thead>
          <tr className="border-b border-line">
            {head.map((title) => (
              <th key={title} scope="col" className={`${cell} font-semibold`}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Costs({ calls, since }: { calls: Overview["calls"]; since: Date | null }) {
  if (!since) return <p className="bg-panel p-4">Nothing measured yet. It starts with the next thing the AI does.</p>;
  const total = calls.reduce((sum, c) => sum + c.cost, 0) / 1e6;
  return (
    <>
      <p className="mb-3">
        {dollars(total)} since {DATE.format(since)}, going by Google&rsquo;s prices. Google&rsquo;s own bill has the last
        word.
      </p>
      <Table head={["For", "Cost", "Times", "Failed", "Takes"]}>
        {calls.map((c) => (
          <tr key={c.what} className="border-b border-line last:border-0">
            <th scope="row" className={`${cell} font-normal`}>
              {c.what}
            </th>
            <td className={cell}>{dollars(c.cost / 1e6)}</td>
            <td className={cell}>{c.n}</td>
            <td className={cell}>{c.failed}</td>
            <td className={cell}>{c.ms ? `${(c.ms / 1000).toFixed(1)} s` : ""}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function People({ everyone }: { everyone: Overview["people"] }) {
  return (
    <Table head={["Person", "Joined", "Last here", "Photo", "Pieces", "Looks", "AI pictures"]}>
      {everyone.map((p) => (
        <tr key={p.id} className="border-b border-line last:border-0">
          <th scope="row" className={`${cell} font-normal`}>
            <span className="block font-semibold">{p.name}</span>
            <span className="block text-sm">{p.email}</span>
          </th>
          <td className={cell}>{DATE.format(p.joined)}</td>
          <td className={cell}>{p.lastDay ? DATE.format(new Date(p.lastDay)) : "Not yet"}</td>
          <td className={cell}>{p.hasPhoto ? "Yes" : "No"}</td>
          <td className={cell}>{p.pieces}</td>
          <td className={cell}>{p.looks}</td>
          <td className={cell}>{p.pictures}</td>
        </tr>
      ))}
    </Table>
  );
}

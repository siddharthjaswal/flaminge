import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { KeepChecking } from "@/components/keep-checking";
import { HangerRail, Working } from "@/components/loaders";
import { Loading } from "@/components/logo";
import { Heart } from "@/components/look-buttons";
import { BackdropSwitch, Scene } from "@/components/scene";
import { requireSession } from "@/lib/auth";
import type { Look } from "@/lib/closet";
import { env } from "@/lib/env";
import { lookName } from "@/lib/look-name";
import { MOST_AT_ONCE } from "@/lib/outfit";
import { isUuid } from "@/lib/uuid";
import { AskFriends } from "./ask-friends";

export const metadata: Metadata = { title: "Compare looks" };
export const maxDuration = 120;

export default function ComparePage({ searchParams }: PageProps<"/looks/compare">) {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-7xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Laying them side by side" />}>
        <Compare searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Compare({ searchParams }: Pick<PageProps<"/looks/compare">, "searchParams">) {
  const { ids, missed } = await searchParams;
  const { closet } = await requireSession();
  const wanted = String(ids ?? "").split(",").filter(isUuid).slice(0, MOST_AT_ONCE);
  const [body, looks] = await Promise.all([closet.body(), Promise.all(wanted.map((id) => closet.looks(id))).then((all) => all.flat())]);
  if (!looks.length) notFound();
  const finished = looks.filter((look) => look.state === "done" && look.imageUrl).map((look) => look.id);
  // A vote is a public link too.
  const canAsk = finished.length > 1 && looks.every((look) => look.canLink || !finished.includes(look.id));
  const vote = canAsk ? await closet.pollResults(finished) : null;
  // What all of them share is said once, so each caption is only what makes it different.
  const shared = looks[0].garments.filter((g) => looks.every((look) => look.garments.some((other) => other.id === g.id)));
  const own = (look: Look) => look.garments.filter((g) => !shared.includes(g) && !shared.some((s) => s.id === g.id));
  return (
    <>
      {looks.some((look) => look.state === "working") && <KeepChecking />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={screenTitle}>Which one?</h1>
        <BackdropSwitch className="w-full sm:w-80" />
      </div>
      {looks.length > 1 && shared.length > 0 && <p className="mt-3">All with {lookName(shared)}.</p>}
      {Number(missed) > 0 && (
        <p role="alert" className="mt-3 font-semibold text-alert">
          You&rsquo;ve reached your picture limit, so {Number(missed) === 1 ? "one look is" : `${Number(missed)} looks are`} missing.
        </p>
      )}
      <ul className={`mt-6 grid grid-cols-2 gap-x-3 gap-y-7 lg:gap-x-6 ${looks.length > 2 ? "lg:grid-cols-4" : "lg:max-w-4xl"}`}>
        {looks.map((look) => {
          const different = own(look);
          const name = lookName(different.length ? different : look.garments);
          return (
            <li key={look.id} className="min-w-0">
              {look.state === "done" && look.imageUrl ? (
                <div className="relative">
                  <Link href={`/looks/${look.id}`} aria-label={`Open: ${name}`} className="block">
                    <Scene src={look.imageUrl} alt="" isCutout={look.isCutout} className="aspect-[3/5] w-full" />
                  </Link>
                  <Heart lookId={look.id} name={name} on={look.favourite} className="absolute top-2 right-2" />
                </div>
              ) : look.state === "working" && body?.isCutout ? (
                <div className="relative">
                  <Scene src={body.imageUrl} alt="You" isCutout wearing={look.garments} className="aspect-[3/5] w-full opacity-70" />
                  <Working>Getting dressed</Working>
                </div>
              ) : (
                <div className="flex aspect-[3/5] w-full items-center justify-center bg-panel px-3 text-center">
                  {look.state === "working" ? <HangerRail>Getting dressed</HangerRail> : "This one didn't work"}
                </div>
              )}
              <p className="mt-3 leading-snug font-semibold">{name}</p>
              {vote?.votes[look.id] && <Votes {...vote.votes[look.id]} />}
            </li>
          );
        })}
      </ul>
      {finished.length > 1 && !canAsk && (
        <p className="mt-10 max-w-md">
          A vote is a link anyone can open, and there&rsquo;s a friend&rsquo;s piece here that they haven&rsquo;t lent you yet.
        </p>
      )}
      {canAsk && (
        <AskFriends
          key={vote?.token}
          lookIds={finished}
          running={vote && { token: vote.token, link: new URL(`/v/${vote.token}`, env.appUrl).href }}
        />
      )}
      <p className="mt-8">
        <Link href="/clothes" className={`${quietButton} inline-flex items-center`}>
          Try something else
        </Link>
      </p>
    </>
  );
}

const LIST = new Intl.ListFormat("en-GB");
function Votes({ n, names }: { n: number; names: string[] }) {
  return (
    <p>
      {n} {n === 1 ? "vote" : "votes"}
      {names.length > 0 && <span className="block text-sm">{LIST.format(names)}</span>}
    </p>
  );
}

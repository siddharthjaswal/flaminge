import Link from "next/link";
import { primaryButton, quietButton, screenTitle } from "@/components/button";
import { Photo } from "@/components/photo";
import { Scene } from "@/components/scene";
import { requireSession } from "@/lib/auth";
import { env } from "@/lib/env";
import { PEOPLE, picture } from "@/lib/samples";
import { anyOf } from "@/lib/any-of";
import { FirstPhoto } from "./first-photo";

/** The first thing a new person sees after signing in, on the closet page as well as here. */
export async function AskForPhoto() {
  const { closet } = await requireSession();
  const gone = await closet.budgetGone({ perDay: env.rendersTotalPerDay, ever: env.rendersEver });
  // Someone different each time, so that everyone gets a turn at being the example.
  const { id } = anyOf(PEOPLE);
  return (
    <div className="grid grid-cols-1 gap-7 lg:grid-cols-2 lg:gap-14">
      <div>
        <h1 className={screenTitle}>One photo is all it takes</h1>
        <p className="mt-3 max-w-md text-lg">
          Stand facing a mirror, head to toe. We&rsquo;ll put you in the closet, and hang up what you&rsquo;re wearing.
        </p>
        <div aria-hidden className="mt-6 grid max-w-md grid-cols-[4fr_5fr] items-end gap-3">
          <div>
            <div className="h-44 rounded-corner bg-[linear-gradient(#cfcac2_76%,#aaa196_76%)] py-3 lg:h-64">
              <Photo eager src={picture(id, "plain")} alt="" className="h-full w-full object-contain" />
            </div>
            <p className="mt-2 font-semibold">A plain photo</p>
          </div>
          <div>
            <Scene isCutout src={picture(id, "best")} alt="" className="h-56 lg:h-80" />
            <p className="mt-2 font-semibold">A minute later</p>
          </div>
        </div>
      </div>
      <div className="lg:pt-2">
        {gone ? (
          <div className="bg-panel px-5 py-6">
            <h2 className="text-2xl font-semibold">{gone === "today" ? "We\u2019re out of pictures for today" : "We\u2019re out of pictures for now"}</h2>
            <p className="mt-2">
              Each one costs us a little, and we&rsquo;ve reached the limit we set{gone === "today" ? " for a day. Come back tomorrow for yours." : " for testing."} You
              can still have a play in the sample closet.
            </p>
            <Link href="/start/closet" className={`${primaryButton} mt-4`}>
              Look around
            </Link>
          </div>
        ) : (
          <FirstPhoto withMeta={Boolean(env.metaApiKey)} />
        )}
        <p className="mt-6 flex flex-wrap gap-x-6">
          {!gone && (
            <Link href="/start/closet" className={`${quietButton} inline-flex items-center`}>
              Look around first
            </Link>
          )}
          <Link href="/add" className={`${quietButton} inline-flex items-center`}>
            Start with my clothes
          </Link>
        </p>
      </div>
    </div>
  );
}

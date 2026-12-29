import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { HangerRail } from "@/components/loaders";
import { Loading } from "@/components/logo";
import { Scene } from "@/components/scene";
import { requireSession } from "@/lib/auth";
import type { Together } from "@/lib/closet";
import { isOccasion, occasionName } from "@/lib/occasions";

export const metadata: Metadata = { title: "Looks together" };

export default function TogetherPage() {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-7xl flex-1 flex-col px-5 lg:mt-8 lg:px-8">
      <Suspense fallback={<Loading label="Gathering everyone" />}>
        <Togethers />
      </Suspense>
    </div>
  );
}

async function Togethers() {
  const { closet } = await requireSession();
  const [togethers, friends] = await Promise.all([closet.togethers(), closet.friends()]);
  return (
    <>
      <h1 className={screenTitle}>Looks together</h1>
      <p className="mt-2 max-w-md text-lg text-balance">
        Two or three of you, dressed for the same occasion, in one picture.
      </p>
      <Link href={friends.length ? "/together/new" : "/people"} className={`${primaryButton} mt-6 max-w-md`}>
        {friends.length ? "Start one" : "Invite a bestie first"}
      </Link>
      {togethers.length > 0 && (
        <ul className="mt-10 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {togethers.map((t) => (
            <li key={t.id}>
              <TogetherCard look={t} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const LIST = new Intl.ListFormat("en-GB");
const withWhom = (look: Together) => LIST.format(look.members.map((m) => (m.isMe ? "You" : m.name)));

function TogetherCard({ look }: { look: Together }) {
  const waitingFor = look.members.filter((m) => !m.ready);
  const needsMe = waitingFor.some((m) => m.isMe);
  return (
    <Link href={`/together/${look.id}`} className="group block">
      {look.imageUrl ? (
        <Scene src={look.imageUrl} alt="" isCutout className="aspect-square w-full" />
      ) : (
        <span className="flex aspect-square w-full items-center justify-center bg-panel px-6 text-center">
          {look.state === "working" ? (
            <HangerRail>Getting everyone dressed</HangerRail>
          ) : needsMe ? (
            "Your turn to pick an outfit"
          ) : waitingFor.length ? (
            `Waiting for ${LIST.format(waitingFor.map((m) => m.name))}`
          ) : look.state === "failed" ? (
            "Didn't work"
          ) : (
            "Everyone's ready"
          )}
        </span>
      )}
      <span className="mt-3 block text-xl leading-snug font-semibold underline-offset-4 group-hover:underline">
        {isOccasion(look.occasion) ? occasionName(look.occasion) : "Together"}
      </span>
      <span className="block">{withWhom(look)}</span>
    </Link>
  );
}

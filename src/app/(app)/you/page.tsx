import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { Working } from "@/components/loaders";
import { Loading } from "@/components/logo";
import { KeepChecking } from "@/components/keep-checking";
import { BackdropSwitch, Scene } from "@/components/scene";
import { PlanLinks } from "@/components/plan-links";
import { ThemePicker } from "@/components/theme";
import { APP_NAME } from "@/lib/app";
import { requireSession } from "@/lib/auth";
import { boughtLeft, canBuyPacks, env, picturesLeft, startOfDay } from "@/lib/env";
import { BodyPhotoForm, DeleteEverything, OpenaiChoice, SignOut } from "./forms";

export const metadata: Metadata = { title: "You" };

export default function YouPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-md px-5 lg:mt-8 lg:max-w-5xl lg:px-8">
      <Suspense fallback={<Loading label="Finding your photo" />}>
        <You />
      </Suspense>
    </div>
  );
}

async function You() {
  const { closet, email, isAdmin } = await requireSession();
  const [body, { length: pieces }, pictures, friends, triedToday] = await Promise.all([
    closet.body(),
    closet.garments(),
    closet.pictures(),
    closet.friends(),
    closet.rendersSince(startOfDay()),
  ]);
  const left = picturesLeft(pictures);
  const bought = boughtLeft(pictures);
  const today = env.tryOnsPerDay(isAdmin, bought > 0);
  const withOpenai = Boolean(env.falKey);
  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-14">
      <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <h1 className={screenTitle}>Your photo</h1>
        {body ? (
          <>
            {body.cutout === "working" && <KeepChecking />}
            <div className="relative mt-6 overflow-hidden">
              <Scene
                src={body.imageUrl}
                alt="Your current photo"
                isCutout={body.isCutout}
                className="aspect-[3/4] w-full lg:aspect-auto lg:h-[calc(100dvh-20rem)] lg:min-h-100"
              />
              {body.cutout === "working" && <Working>Cutting you out</Working>}
            </div>
            <p role="status" className="mt-2 empty:hidden">
              {body.cutout === "failed" &&
                "We couldn't cut you out of this photo. Try again from your closet, or use one with a plainer background."}
            </p>
            <BackdropSwitch className="mt-4" />
            <details className="mt-4">
              <summary className="min-h-11 font-semibold">Use a different photo</summary>
              <BodyPhotoForm withOpenai={withOpenai} />
            </details>
          </>
        ) : (
          <BodyPhotoForm withOpenai={withOpenai} />
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-10">
        <Part title="Plan and share">
          <PlanLinks />
        </Part>

        <Part title="Theme">
          <ThemePicker />
        </Part>

        {left !== null && (
          <Part title="AI pictures">
            <p className="text-lg">
              {bought > 0 ? `${left} left, ${bought} of them bought` : `${left} of ${env.picturesPerPerson} left`}
            </p>
            <p className="mt-1">
              Today you can start {Math.max(0, today - triedToday)} more {today - triedToday === 1 ? "try-on" : "try-ons"}, out of {today} a day.
            </p>
            <p className="mt-1">
              Each new piece, each photo of you, each new look and each set of extra views or stickers uses one. Add clothes together
              and four pieces use only two. Opening a saved look is free, and one that doesn&rsquo;t work is given back.
            </p>
            {canBuyPacks(isAdmin) && <More href="/packs">Get more pictures</More>}
          </Part>
        )}

        {withOpenai && body && (
          <Part title="Who draws your looks">
            <p className="mb-3">
              Google&rsquo;s AI does, unless you let OpenAI. That costs us about half as much, which keeps {APP_NAME} going
              for longer. You can change your mind any time.
            </p>
            <OpenaiChoice allowed={body.onOpenai} />
          </Part>
        )}

        {pieces > 0 && (
          <Part title="Your clothes">
            <p>
              {pieces} {pieces === 1 ? "piece" : "pieces"} in your closet.
            </p>
            <More href="/clothes">See and edit them all</More>
          </Part>
        )}

        <Part title="Your sizes">
          <p>Add your measurements and we&rsquo;ll suggest a size for whatever you want to buy.</p>
          <More href="/you/sizes">See your sizes</More>
        </Part>

        <Part title="Shared closets">
          <p>
            {friends.length
              ? `You share with ${friends.map((f) => f.name).join(", ")}.`
              : "See your partner's or a friend's clothes, and let them see yours."}
          </p>
          <More href="/people">{friends.length ? "Manage sharing" : "Invite someone"}</More>
        </Part>

        <Part title="Privacy">
          <p>What we keep, who can see it, and what goes to Google, fal and OpenAI.</p>
          <More href="/privacy">Read how it works</More>
        </Part>

        {email && (
          <Part title="Account">
            <p className="break-words">Signed in as {email}</p>
            <SignOut />
          </Part>
        )}

        {(email || body || pieces > 0) && (
          <Part title="Delete everything">
            <p className="mb-2">
              Removes your account, photo, clothes and looks straight away, and from our backups within 14 days. Google
              forgets what it was sent within 55 days.{" "}
              {body?.onOpenai && <>OpenAI does within about 30, and fal is told to keep nothing. </>}
              {bought > 0 && <>The {bought} pictures you bought and haven&rsquo;t used go too. </>}
              This can&rsquo;t be undone.
            </p>
            <DeleteEverything />
          </Part>
        )}
      </div>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function More({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={`${quietButton} inline-flex items-center`}>
      {children}
    </Link>
  );
}

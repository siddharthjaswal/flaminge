import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { quietButton, screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { KeepChecking } from "@/components/keep-checking";
import { PieceRow } from "@/components/piece-row";
import { BackdropSwitch, Scene } from "@/components/scene";
import { ThemePicker } from "@/components/theme";
import { requireSession } from "@/lib/auth";
import { env, picturesLeft } from "@/lib/env";
import { BodyPhotoForm, DeleteEverything, SignOut } from "./forms";

export const metadata: Metadata = { title: "You" };

export default function YouPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-md px-5">
      <h1 className={screenTitle}>Your photo</h1>
      <Suspense fallback={<Loading label="Finding your photo" />}>
        <You />
      </Suspense>
    </div>
  );
}

async function You() {
  const { closet, email } = await requireSession();
  const [body, garments, used, friends] = await Promise.all([
    closet.body(),
    closet.garments(),
    closet.picturesUsed(),
    closet.friends(),
  ]);
  const left = picturesLeft(used);
  return (
    <>
      {body ? (
        <>
          {body.cutout === "working" && <KeepChecking />}
          <Scene
            src={body.imageUrl}
            alt="Your current photo"
            isCutout={body.isCutout}
            className="mt-6 aspect-[3/4] w-full"
          />
          <p role="status" className="mt-2 empty:hidden">
            {body.cutout === "working" && "Cutting you out of the background"}
            {body.cutout === "failed" && "We couldn't cut you out of this photo. Try again from your closet, or use one with a plainer background."}
          </p>
          <BackdropSwitch className="mt-4" />
          <details className="mt-4">
            <summary className="min-h-11 font-bold">Use a different photo</summary>
            <BodyPhotoForm />
          </details>
        </>
      ) : (
        <BodyPhotoForm />
      )}

      {garments.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold">Everything in your closet</h2>
          <ul className="mt-4 flex flex-col gap-1">
            {garments.map((g) => (
              <li key={g.id}>
                <PieceRow garment={g} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-12">
        <h2 className="text-xl font-extrabold">Shared closets</h2>
        <p className="mt-2">
          {friends.length
            ? `You share with ${friends.map((f) => f.name).join(", ")}.`
            : "See your partner's or a friend's clothes, and let them see yours."}
        </p>
        <Link href="/people" className={`${quietButton} inline-flex items-center`}>
          {friends.length ? "Manage sharing" : "Invite someone"}
        </Link>
      </section>

      {left !== null && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold">AI pictures</h2>
          <p className="mt-2 text-lg">
            {left} of {env.picturesPerPerson} left
          </p>
          <p className="mt-1">
            Each new piece, each photo of you and each new look uses one. Add clothes together and four pieces use only
            two. Opening a saved look is free, and one that doesn&rsquo;t work is given back.
          </p>
        </section>
      )}

      <section className="mt-12">
        <h2 className="mb-4 text-xl font-extrabold">Theme</h2>
        <ThemePicker />
      </section>

      {email && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold">Account</h2>
          <p className="mt-2 break-words">Signed in as {email}</p>
          <SignOut />
        </section>
      )}

      <section className="mt-12">
        <h2 className="text-xl font-extrabold">Privacy</h2>
        <p className="mt-2">What we keep, who can see it, and what goes to Google.</p>
        <Link href="/privacy" className={`${quietButton} inline-flex items-center`}>
          Read how it works
        </Link>
      </section>

      {(email || body || garments.length > 0) && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold">Delete everything</h2>
          <p className="mt-2 mb-2">
            Removes your account, photo, clothes and looks straight away, and from our backups within 14 days. Google
            forgets what it was sent within 55 days. This can&rsquo;t be undone.
          </p>
          <DeleteEverything />
        </section>
      )}
    </>
  );
}

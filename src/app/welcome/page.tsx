import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { preload } from "react-dom";
import { Hanger } from "@/components/hanger";
import { Logo } from "@/components/logo";
import { Photo } from "@/components/photo";
import { Scene } from "@/components/scene";
import { currentSession } from "@/lib/auth";
import { APP_NAME } from "@/lib/app";
import { env } from "@/lib/env";
import { nextPath } from "@/lib/next-path";
import { wearing } from "@/lib/samples";
import { signInError } from "@/lib/sign-in-errors";
import { FIRST_LOOK } from "@/lib/theme";
import { SampleCloset } from "./sample-closet";
import { SignIn } from "./sign-in";

export const metadata: Metadata = { title: { absolute: `${APP_NAME}: see your clothes on you` } };

const LOOKS = [
  { name: "Sunday brunch", src: wearing("tee", "skirt"), alt: "A woman in a plum t-shirt and a pleated pink skirt" },
  { name: "Cousin's wedding", src: wearing("saree"), alt: "The same woman in a red and gold silk saree" },
  { name: "Diwali at home", src: wearing("kurta", "jeans"), alt: "The same woman in an ivory kurta and jeans" },
];

/** What goes in, and what comes out. */
const STORIES = [
  {
    title: "From the bed to the rail",
    text: "One snapshot. We cut it out, iron it and hang it up.",
    before: { src: "/samples/crumpled-kurta.webp", alt: "An ivory kurta lying crumpled on an unmade bed" },
    after: { src: "/samples/kurta.webp", alt: "The same kurta, flat and facing you", worn: false },
  },
  {
    title: "Folded in, draped out",
    text: "Sarees and lehengas too, pallu and all.",
    before: { src: "/samples/outfits/w-wedding.webp", alt: "A red silk saree, folded" },
    after: { src: wearing("saree"), alt: "A woman wearing that saree, draped", worn: true },
  },
  {
    title: "One photo of you, any outfit",
    text: "See it on yourself before you wear it, or before you buy it.",
    before: { src: "/samples/plain-photo.webp", alt: "A plain photo of a woman in a grey t-shirt and black trousers" },
    after: { src: wearing("shirt", "skirt"), alt: "The same woman in a teal shirt and a pink pleated skirt", worn: true },
  },
];

export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  // Only the styles mention the room, so without this it isn't asked for until they're here.
  preload(`/scenes/${FIRST_LOOK}.webp`, { as: "image", fetchPriority: "high" });
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 pb-44 lg:pb-16">
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-12 lg:px-8 lg:pt-10">
        <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-6 lg:sticky lg:top-0 lg:pt-20">
          <p className="flex items-center gap-2.5 logo-text font-display text-(length:--logo-size) leading-tight text-title">
            <Logo className="size-11" />
            {APP_NAME}
          </p>
          <h1 className="mt-5 text-4xl leading-[1.1] font-semibold text-balance lg:text-6xl">
            See your clothes on you before you get dressed
          </h1>
          <p className="mt-4 max-w-md text-lg lg:mb-8">
            Put your closet on your phone, slide together an outfit, and try it on.
          </p>
          <div className="fixed inset-x-0 bottom-0 z-10 rounded-none border-t border-line bg-panel px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:static lg:max-w-md lg:border-0 lg:bg-transparent lg:p-0">
            {/* No button until we know where to go next, or an early tap would lose a shared link. */}
            <Suspense fallback={<div className="h-22" />}>
              <SignInFromLink searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
        <SampleCloset />
      </div>

      <section className="mt-16 px-5 lg:px-8">
        <h2 className="text-3xl font-semibold">Keep every look</h2>
        <p className="mt-2 max-w-md">Save outfits for the days that matter, and compare them side by side.</p>
        <ul className="mt-6 grid grid-cols-3 gap-3 lg:gap-6">
          {LOOKS.map(({ name, src, alt }) => (
            <li key={name}>
              <Scene below isCutout src={src} alt={alt} className="h-52 lg:h-120" />
              <p className="mt-2 leading-snug">{name}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 px-5 lg:px-8">
        <h2 className="text-3xl font-semibold text-balance">You own more outfits than you think</h2>
        <ul className="mt-6 grid gap-10 lg:grid-cols-3 lg:gap-8">
          {STORIES.map(({ title, text, before, after }) => (
            <li key={title}>
              <div className="grid h-60 grid-cols-2 gap-1.5 lg:h-64">
                <Photo src={before.src} alt={before.alt} className="h-full w-full bg-panel object-cover object-top" />
                {after.worn ? (
                  <Scene below isCutout src={after.src} alt={after.alt} className="h-full w-full" />
                ) : (
                  <span className="rails relative block overflow-hidden bg-panel pt-2">
                    <span aria-hidden className="absolute inset-x-0 top-3 h-1 bg-rail" />
                    <Hanger onRail className="relative mx-auto w-20" />
                    <Photo src={after.src} alt={after.alt} className="cloth relative mx-auto -mt-8 h-48 w-[88%] object-contain object-top" />
                  </span>
                )}
              </div>
              <h3 className="mt-3 text-xl font-semibold">{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-md text-lg">Your photos are private. Delete everything whenever you like.</p>
        <p className="mt-4">The woman and the clothes on this page were made with AI.</p>
        <Link href="/privacy" className="mt-2 inline-flex min-h-11 items-center underline decoration-1 underline-offset-4">
          Your privacy
        </Link>
      </section>
    </main>
  );
}

async function SignInFromLink({ searchParams }: Pick<PageProps<"/welcome">, "searchParams">) {
  const { next: wanted, error } = await searchParams;
  const next = nextPath(wanted);
  if (await currentSession()) redirect(next);
  return <SignIn next={next} problem={signInError(error)} mock={!env.google} open={env.openSignup} />;
}

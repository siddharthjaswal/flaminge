import type { Metadata } from "next";
import { Suspense } from "react";
import { signInWithGoogle } from "@/app/actions";
import { Figure } from "@/components/figure";
import { GoogleButton } from "@/components/google-button";
import { Logo } from "@/components/logo";
import { APP_NAME } from "@/lib/app";
import { nextPath } from "@/lib/next-path";
import type { SampleId } from "@/lib/samples";
import { SampleCloset } from "./sample-closet";

export const metadata: Metadata = { title: { absolute: `${APP_NAME}: see your clothes on you` } };

const LOOKS: { name: string; wearing: SampleId[] }[] = [
  { name: "Sunday brunch", wearing: ["tee", "skirt"] },
  { name: "Cousin's wedding", wearing: ["saree"] },
  { name: "Diwali at home", wearing: ["kurta", "jeans"] },
];

const FEATURES = [
  {
    title: "Add clothes in seconds",
    text: "Take a photo, or paste a link from a shop to try something before you buy it.",
  },
  { title: "See it on you", text: "Pick an outfit, tap once, and AI shows it on your own photo." },
  { title: "Only yours", text: "Your photos are private. Delete everything whenever you like." },
];

export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 pb-44 lg:pb-16">
      <div className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-12 lg:px-8 lg:pt-10">
        <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-6">
          <p className="flex items-center gap-2.5 font-display text-4xl text-title">
            <Logo className="size-11" />
            {APP_NAME}
          </p>
          <h1 className="mt-5 text-4xl leading-[1.1] font-semibold text-balance lg:text-6xl">
            See your clothes on you before you get dressed
          </h1>
          <p className="mt-4 max-w-md text-lg lg:mb-8">
            Put your closet on your phone, slide together an outfit, and try it on.
          </p>
          <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-panel px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:static lg:max-w-md lg:border-0 lg:bg-transparent lg:p-0">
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
          {LOOKS.map(({ name, wearing }) => (
            <li key={name}>
              <div className="bg-[linear-gradient(var(--sky-top),var(--sky-mid)_60%,var(--sky-low))] px-2 pt-3">
                <Figure wearing={wearing} label={`Drawing of a look for: ${name}`} className="mx-auto h-48 lg:h-96" />
              </div>
              <p className="mt-2 leading-snug">{name}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 px-5 lg:px-8">
        <h2 className="sr-only">What you can do</h2>
        <ul className="grid gap-8 lg:grid-cols-3">
          {FEATURES.map(({ title, text }) => (
            <li key={title} className="border-t border-line pt-5">
              <h3 className="text-xl font-semibold">{title}</h3>
              <p className="mt-1">{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10">Coming next: outfit ideas from your own closet, for the weather and the occasion.</p>
        <p className="mt-2">The clothes and people on this page are drawings.</p>
      </section>
    </main>
  );
}

async function SignInFromLink({ searchParams }: Pick<PageProps<"/welcome">, "searchParams">) {
  return <SignIn next={nextPath((await searchParams).next)} />;
}

function SignIn({ next }: { next: string }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <GoogleButton />
      {/* Remove this line when real Google sign-in replaces the mock. */}
      <p className="mt-2 text-center text-sm">Preview: this signs you in as a guest, without contacting Google.</p>
    </form>
  );
}

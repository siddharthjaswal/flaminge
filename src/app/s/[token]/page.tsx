import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, screenTitle } from "@/components/button";
import { Loading, Logo } from "@/components/logo";
import { BackdropSwitch, Scene } from "@/components/scene";
import { APP_NAME } from "@/lib/app";
import { sharedLook } from "@/lib/closet";
import { env } from "@/lib/env";
import { lookName } from "@/lib/look-name";

type Props = PageProps<"/s/[token]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const look = await sharedLook(token);
  // Search engines shouldn't list people's looks, and other sites shouldn't learn the link.
  const hidden = { robots: { index: false, follow: false }, referrer: "no-referrer" } as const;
  if (!look) return { title: "Look", ...hidden };
  const title = lookName(look.pieces);
  const description = `A look on ${APP_NAME}. Made with AI.`;
  return {
    title,
    description,
    ...hidden,
    openGraph: {
      title,
      description,
      siteName: APP_NAME,
      type: "website",
      images: [{ url: new URL(`/s/${token}/preview`, env.appUrl), width: 1200, height: 630, type: "image/jpeg" }],
    },
    twitter: { card: "summary_large_image" },
  };
}

/** What someone sees when a friend sends them a look. No account needed. */
export default function SharedLookPage({ params }: Props) {
  return (
    <>
      <header className="mx-auto w-full max-w-5xl px-5 pt-[max(1rem,env(safe-area-inset-top))] lg:px-8">
        <Link
          href="/welcome"
          className="logo-text inline-flex items-center gap-2.5 font-display text-(length:--logo-size) leading-tight text-title"
        >
          <Logo className="size-10" />
          {APP_NAME}
        </Link>
      </header>
      <main className="mx-auto mt-4 flex w-full max-w-5xl flex-1 flex-col px-5 pb-10 lg:mt-8 lg:px-8">
        <Suspense fallback={<Loading label="Opening the look" />}>
          <SharedLook params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function SharedLook({ params }: Pick<Props, "params">) {
  const { token } = await params;
  const look = await sharedLook(token);
  if (!look) {
    return (
      <div className="mx-auto mt-6 w-full max-w-md">
        <h1 className={screenTitle}>This look isn&rsquo;t shared any more</h1>
        <p className="mt-3 mb-8 text-lg">Whoever sent it has stopped sharing, or the link is missing a piece.</p>
        <Link href="/welcome" className={primaryButton}>
          See what {APP_NAME} is
        </Link>
      </div>
    );
  }
  const name = lookName(look.pieces);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
      <div>
        <Scene
          src={`/s/${token}/picture`}
          alt={`Someone wearing ${name}`}
          isCutout={look.isCutout}
          className="h-[62dvh] w-full lg:h-[calc(100dvh-11rem)] lg:min-h-120"
        />
        {look.isCutout && <BackdropSwitch className="mt-3" />}
      </div>
      <div className="lg:pt-4">
        <h1 className={`${screenTitle} text-balance`}>{name}</h1>
        <p className="mt-3">Made with AI. It shows the style, not how the size will fit.</p>
        <ul className="mt-6 flex flex-col gap-2">
          {look.pieces.map((piece, i) => (
            <li key={i} className="bg-panel px-4 py-3">
              {piece.name}
              {piece.brand && <span className="block text-sm">{piece.brand}</span>}
            </li>
          ))}
        </ul>
        <Link href="/welcome" className={`${primaryButton} mt-8`}>
          See your own clothes on you
        </Link>
      </div>
    </div>
  );
}

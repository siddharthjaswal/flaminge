import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Contact } from "@/components/contact";
import { list, Part, PublicPage } from "@/components/public-page";
import { APP_NAME } from "@/lib/app";
import { inRupees, PACKS } from "@/lib/packs";

export const metadata: Metadata = { title: "Terms" };

const link = "font-semibold underline decoration-1 underline-offset-4";

export default function TermsPage() {
  return (
    <PublicPage title="Terms" changed="31 December 2026">
      <p className="mt-6 text-lg">
        {APP_NAME} is an online wardrobe. You add photos of your clothes and of yourself, and AI shows you outfits on you. By
        using it you agree to these terms. How we handle your photos is on the{" "}
        <Link href="/privacy" className={link}>
          privacy page
        </Link>
        .
      </p>

      <Part title="Who can use it">
        <ul className={list}>
          <li>You must be 18 or over.</li>
          <li>Photos of a person must be of you. Never add someone else, or anyone under 18.</li>
          <li>No nudity, swimwear, or anything unlawful or meant to hurt someone.</li>
          <li>We can close an account that breaks these rules.</li>
        </ul>
      </Part>

      <Part title="What the pictures are">
        <p>
          AI makes them. They show the style of an outfit, not how a size will fit, and they can get details wrong. Don&rsquo;t
          rely on one to decide what to buy, and don&rsquo;t pass it off as a real photo.
        </p>
        <p>Your photos stay yours, and you can use the pictures made for you however you like, within the law.</p>
      </Part>

      <Part title="Free pictures and packs">
        <p>Everyone starts with some free AI pictures. We may change how many new people get.</p>
        <p>Packs hold more of them. You pay once, in rupees, and the price is all you pay:</p>
        <ul className={list}>
          {PACKS.map(({ id, name, pictures, rupees }) => (
            <li key={id}>
              {name}: {pictures} pictures for {inRupees(rupees)}
            </li>
          ))}
        </ul>
        <p>
          One picture makes a new look, four poses, four stickers, or cuts out something you add. Bought pictures don&rsquo;t
          run out while your account and {APP_NAME} exist, and nothing renews by itself. They&rsquo;re added as soon as your
          payment is confirmed, usually within a minute. Nothing is posted to you.
        </p>
        <p>
          They can&rsquo;t be sold, moved to another account or swapped for money. If you delete your account, any you
          haven&rsquo;t used go with it.
        </p>
        <p>Packs are on sale in India only, and Razorpay takes the payment. They may not be on sale to everyone yet.</p>
        <p>
          <Link href="/refunds" className={link}>
            When you can get your money back
          </Link>
        </p>
      </Part>

      <Part title="If something goes wrong">
        <p>
          A picture that doesn&rsquo;t work is given back to you by itself. We do our best to keep {APP_NAME} running and your
          closet safe, but it&rsquo;s new, and it can stop for a while or lose something. If we ever close it, we&rsquo;ll tell
          you first and refund the bought pictures you haven&rsquo;t used.
        </p>
        <p>
          Nothing here takes away rights the law gives you. Beyond those, the most we owe you is what you paid us in the last
          12 months. Indian law applies.
        </p>
      </Part>

      <Part title="Changes, and how to reach us">
        <p>
          If these terms change, we&rsquo;ll change this page and its date first. A change never takes away pictures you&rsquo;ve
          already bought. For questions or complaints, contact{" "}
          <Suspense fallback="us">
            <Contact subject={`${APP_NAME} terms`} />
          </Suspense>
          .
        </p>
      </Part>
    </PublicPage>
  );
}

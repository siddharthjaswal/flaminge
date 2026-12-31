import type { Metadata } from "next";
import { Suspense } from "react";
import { Contact } from "@/components/contact";
import { list, Part, PublicPage } from "@/components/public-page";
import { APP_NAME } from "@/lib/app";
import { REFUND_DAYS } from "@/lib/packs";

export const metadata: Metadata = { title: "Refunds" };

export default function RefundsPage() {
  return (
    <PublicPage title="Refunds and cancellations" changed="31 December 2026">
      <Part title="When you get your money back">
        <ul className={list}>
          <li>You changed your mind: the full price, within {REFUND_DAYS} days, if you haven&rsquo;t used any of the pack.</li>
          <li>You were charged twice, or paid and got no pictures: the full price of that payment.</li>
          <li>We close {APP_NAME}: the share of the pack you haven&rsquo;t used.</li>
        </ul>
        <p>
          A picture that doesn&rsquo;t work is given back to you by itself, so you can make it again. We can&rsquo;t refund pictures
          you&rsquo;ve already made.
        </p>
      </Part>
      <Part title="How to ask">
        <p>
          Write to{" "}
          <Suspense fallback="us">
            <Contact subject={`${APP_NAME} refund`} />
          </Suspense>{" "}
          with the date, the amount, and the payment number from Razorpay&rsquo;s receipt. We answer within 3 working days.
        </p>
        <p>The money goes back the way you paid. Banks usually take 5 to 7 working days after we send it.</p>
      </Part>
      <Part title="Cancelling">
        <p>There&rsquo;s nothing to cancel. Packs are bought once, and we never charge you again by ourselves.</p>
      </Part>
    </PublicPage>
  );
}

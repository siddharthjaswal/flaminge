import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env.ts";

/**
 * Razorpay takes the money, on its own page: we send people there and they come back. Nothing of theirs runs in the app,
 * and no card or UPI details come near us. Everything it tells us is checked: its messages are signed, and whether
 * something is paid is always asked of Razorpay itself.
 */
const PATIENCE_MS = 15_000;
const OPEN_FOR_SECONDS = 60 * 60;

type Link = {
  id: string;
  short_url: string;
  status: "created" | "partially_paid" | "expired" | "cancelled" | "paid";
  reference_id: string;
  currency: string;
  amount: number;
  amount_paid: number;
  payments: { payment_id?: string }[] | null;
};

async function ask(path: string, body?: object): Promise<Link> {
  const { razorpay, razorpayUrl } = env;
  if (!razorpay) throw new Error("Razorpay isn't set up");
  const response = await fetch(`${razorpayUrl}/v1/payment_links${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      authorization: `Basic ${Buffer.from(`${razorpay.keyId}:${razorpay.keySecret}`).toString("base64")}`,
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(PATIENCE_MS),
  });
  const answer = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`Razorpay answered ${response.status} ${answer?.error?.description ?? ""}`.trim());
  return answer;
}

/** A page to pay on, open for an hour. It isn't told who is paying: they type what it needs there themselves. */
export async function openPaymentPage({ id, paise, description }: { id: string; paise: number; description: string }) {
  const link = await ask("", {
    amount: paise,
    currency: "INR",
    description,
    reference_id: id,
    expire_by: Math.floor(Date.now() / 1000) + OPEN_FOR_SECONDS,
    notify: { sms: false, email: false },
    reminder_enable: false,
    callback_url: new URL("/api/razorpay/return", env.appUrl).href,
    callback_method: "get",
  });
  if (!link.id || !/^https?:\/\//.test(link.short_url)) throw new Error("Razorpay gave no page to pay on");
  return { linkId: link.id, url: link.short_url };
}

/** The payment that settled this in full, or null when it hasn't been. */
export async function paymentFor({ id, linkId, paise }: { id: string; linkId: string; paise: number }) {
  const link = await ask(`/${encodeURIComponent(linkId)}`);
  const isSettled = link.status === "paid" && link.reference_id === id && link.currency === "INR" && link.amount_paid === paise;
  return isSettled ? (link.payments?.[0]?.payment_id ?? linkId) : null;
}

/** Whether a message really came from Razorpay. It signs the exact text, so check before reading it. */
export function isFromRazorpay(text: string, signature: string | null) {
  if (!env.razorpay || !signature) return false;
  const ours = createHmac("sha256", env.razorpay.webhookSecret).update(text).digest();
  const theirs = Buffer.from(signature, "hex");
  return theirs.length === ours.length && timingSafeEqual(theirs, ours);
}

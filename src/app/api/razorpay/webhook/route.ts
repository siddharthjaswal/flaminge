import { report } from "@/lib/monitor";
import { refunded, settle } from "@/lib/purchases";
import { isFromRazorpay } from "@/lib/razorpay";
import { isUuid } from "@/lib/uuid";

type Message = {
  event?: string;
  payload?: {
    payment_link?: { entity?: { reference_id?: string } };
    refund?: { entity?: { payment_id?: string; amount?: number } };
  };
};

/** Razorpay's own word that something was paid or refunded, for when people don't come back to the app after paying. */
export async function POST(request: Request) {
  const text = await request.text();
  if (!isFromRazorpay(text, request.headers.get("x-razorpay-signature"))) return new Response("Bad signature", { status: 400 });
  try {
    const { event, payload } = JSON.parse(text) as Message;
    const id = payload?.payment_link?.entity?.reference_id ?? "";
    if (event === "payment_link.paid" && isUuid(id)) await settle(id);
    const refund = payload?.refund?.entity;
    if (event === "refund.processed" && refund?.payment_id && refund.amount) await refunded(refund.payment_id, refund.amount);
    return new Response("OK");
  } catch (error) {
    // Anything but a success makes Razorpay try again later.
    await report("Packs", error);
    return new Response("Try again", { status: 500 });
  }
}

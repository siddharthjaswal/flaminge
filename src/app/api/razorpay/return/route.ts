import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { report } from "@/lib/monitor";
import { settle } from "@/lib/purchases";
import { isUuid } from "@/lib/uuid";

/**
 * Where Razorpay sends people after paying. What's in the address could be made up, so it only says which purchase to
 * ask Razorpay about.
 */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("razorpay_payment_link_reference_id") ?? "";
  if (!env.razorpay || !isUuid(id)) redirect("/packs");
  // The Packs page asks again if this doesn't work.
  await settle(id).catch((error) => report("Packs", error));
  redirect(`/packs?bought=${id}`);
}

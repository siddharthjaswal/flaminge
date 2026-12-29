import type { Instrumentation } from "next";

/** Only where pm2 runs it: there the old copy has stopped by the time this one starts, so nothing is still working. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.pm_id === undefined) return;
  const { tidyAfterRestart } = await import("./lib/after-restart");
  try {
    const found = await tidyAfterRestart(new Date());
    if (Object.values(found).some(Boolean)) console.log("Cut off by the restart:", JSON.stringify(found));
  } catch (error) {
    console.error("Couldn't tidy up after the restart:", error); // The app is still fine without it.
  }
}

/** Every error a page, action or route didn't handle itself ends up on the Stats page. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME === "edge") return;
  const { report } = await import("./lib/monitor");
  // The route's pattern, never the address itself: that can hold a private link.
  await report(`${context.routeType} ${context.routePath}`, error);
};

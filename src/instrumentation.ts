import type { Instrumentation } from "next";

/** Every error a page, action or route didn't handle itself ends up on the Stats page. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME === "edge") return;
  const { report } = await import("./lib/monitor");
  // The route's pattern, never the address itself: that can hold a private link.
  await report(`${context.routeType} ${context.routePath}`, error);
};

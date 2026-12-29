/** Where to go after signing in. Only ever a path inside this app, never another site. */
export function nextPath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  try {
    const url = new URL(value, "http://app.invalid");
    return url.host === "app.invalid" ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}

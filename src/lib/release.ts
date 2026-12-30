import { unstable_isUnrecognizedActionError as isUnrecognizedAction } from "next/navigation";

/** Something this page needs from the server went away with the last release: an action, or a file of code. */
export const isFromOldRelease = (problem: unknown) =>
  isUnrecognizedAction(problem) ||
  (problem instanceof Error && (problem.name === "ChunkLoadError" || /failed to load chunk|loading chunk|dynamically imported module/i.test(problem.message)));

const KEY = "reloaded-for-release";
const ENOUGH_MS = 60_000;

/** Gets the new release. False when that was just tried, so a page that's broken for real can't go round in circles. */
export function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < ENOUGH_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false; // Without somewhere to note it, there's no telling how often this has happened.
  }
  location.reload();
  return true;
}

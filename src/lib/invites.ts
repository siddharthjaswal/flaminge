import "server-only";
import { readFile } from "node:fs/promises";
import { env } from "./env.ts";

/**
 * Who may sign in with Google: one email per line in INVITES_FILE, read each time so changes count at once.
 * Without a file nobody gets in, unless OPEN_SIGNUP=1 says that everyone may.
 */
export async function isInvited(email: string) {
  if (env.openSignup) return true;
  if (!env.invitesFile) return false;
  const list = await readFile(/* turbopackIgnore: true */ env.invitesFile, "utf8").catch(() => "");
  return list
    .split("\n")
    .map((line) => line.split("#")[0].trim().toLowerCase())
    .includes(email.trim().toLowerCase());
}

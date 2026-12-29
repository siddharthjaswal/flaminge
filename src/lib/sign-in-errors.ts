export const NOT_INVITED = "NOT_INVITED";

/** Turns the code in the address after a failed sign-in into something a person can act on. */
export function signInError(code: string | string[] | undefined) {
  if (!code) return null;
  if (code === NOT_INVITED)
    return "That Google account isn't on the invite list yet. Ask for an invite, or try another.";
  if (code === "access_denied") return "You cancelled the Google sign-in.";
  return "Google sign-in didn't work. Try again.";
}

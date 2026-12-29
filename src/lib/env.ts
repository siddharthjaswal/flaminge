import "server-only";
import { resolve } from "node:path";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Copy .env.example to .env.local and fill it in.`);
  return value;
}

export const env = {
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  get authSecret() {
    return required("AUTH_SECRET");
  },
  get appUrl() {
    return required("APP_URL");
  },
  get photoDir() {
    return resolve(/* turbopackIgnore: true */ process.cwd(), process.env.PHOTO_DIR || ".data/photos");
  },
  /** Null means the Google button is a mock that starts a guest account. */
  get google() {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  },
  get invitesFile() {
    return process.env.INVITES_FILE || null;
  },
  get openSignup() {
    return process.env.OPEN_SIGNUP === "1";
  },
  get geminiApiKey() {
    return process.env.GEMINI_API_KEY || null;
  },
  get geminiImageModel() {
    return process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3";
  },
  get geminiTextModel() {
    return process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite";
  },
  get rendersPerUserPerDay() {
    return Number(process.env.RENDERS_PER_USER_PER_DAY || 20);
  },
  get rendersTotalPerDay() {
    return Number(process.env.RENDERS_TOTAL_PER_DAY || 200);
  },
  /** The hard stop on spending: no more AI pictures, try-ons or cut-outs, once this many have ever been made. */
  get rendersEver() {
    return Number(process.env.RENDERS_EVER || Infinity);
  },
  get readsPerDay() {
    return Number(process.env.READS_PER_DAY || 300);
  },
  get maxGarments() {
    return Number(process.env.MAX_GARMENTS || 200);
  },
};

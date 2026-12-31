import "server-only";
import { resolve } from "node:path";
import type { Pictures } from "./picture-use";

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
  /** Who sees the Stats page: emails separated by commas. */
  get adminEmails() {
    return (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  },
  /** Shown on the privacy page and on shared looks. */
  get contactEmail() {
    return process.env.CONTACT_EMAIL || null;
  },
  get geminiApiKey() {
    return process.env.GEMINI_API_KEY || null;
  },
  get geminiImageModel() {
    return process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3";
  },
  /** For fal.ai, which we reach OpenAI through. Makes looks more cheaply, for people who allowed it. Null leaves them to Gemini. */
  get falKey() {
    return process.env.FAL_KEY || null;
  },
  get falUrl() {
    return process.env.FAL_URL || "https://fal.run";
  },
  /** For selling packs. Null means nothing is for sale. */
  get razorpay() {
    const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: keySecret, RAZORPAY_WEBHOOK_SECRET: webhookSecret } = process.env;
    return keyId && keySecret && webhookSecret ? { keyId, keySecret, webhookSecret } : null;
  },
  get razorpayUrl() {
    return process.env.RAZORPAY_URL || "https://api.razorpay.com";
  },
  get razorpayIsTest() {
    return process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") ?? false;
  },
  get geminiTextModel() {
    return process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite";
  },
  /** Judging what goes with what needs more thought than reading a photo. */
  get geminiStylistModel() {
    return process.env.GEMINI_STYLIST_MODEL || "gemini-3.8-flash";
  },
  /**
   * Try-ons one person can start in a day. Whoever runs the app gets more, since they're the one testing it. So does
   * anyone with pictures they paid for: this is only there to stop something going wrong over and over.
   */
  tryOnsPerDay(isAdmin: boolean, hasBought: boolean) {
    if (hasBought) return Number(process.env.RENDERS_PER_BUYER_PER_DAY || 60);
    const everyone = Number(process.env.RENDERS_PER_USER_PER_DAY || 20);
    return isAdmin ? Math.max(everyone, Number(process.env.RENDERS_PER_ADMIN_PER_DAY || 20)) : everyone;
  },
  get rendersTotalPerDay() {
    return Number(process.env.RENDERS_TOTAL_PER_DAY || 200);
  },
  /** How many AI pictures one person can have in all, or null for no limit. */
  get picturesPerPerson() {
    return Number(process.env.PICTURES_PER_PERSON) || null;
  },
  /** The hard stop on spending: no more AI pictures, try-ons or cut-outs, once this many have ever been made. */
  get rendersEver() {
    return Number(process.env.RENDERS_EVER || Infinity);
  },
  /** Looks that get new poses by themselves, for one person in a day. Each is one AI picture. 0 turns it off. */
  get posesPerDay() {
    return Number(process.env.POSES_PER_DAY || 5);
  },
  get readsPerDay() {
    return Number(process.env.READS_PER_DAY || 300);
  },
  /** Safety checks on new photos. Kept apart from reading them, so one can't use up the other. */
  get checksPerDay() {
    return Number(process.env.CHECKS_PER_DAY || 700);
  },
  get maxGarments() {
    return Number(process.env.MAX_GARMENTS || 200);
  },
};

/** Days here start at midnight UTC, which is 5:30 in the morning in India. */
export function startOfDay() {
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);
  return midnight;
}

/** Null when there's no limit per person, or no AI to spend it on. */
export function picturesLeft({ used, ...rest }: Pictures) {
  const { picturesPerPerson, geminiApiKey } = env;
  return picturesPerPerson && geminiApiKey ? Math.max(0, picturesPerPerson - used) + boughtLeft(rest) : null;
}

export const boughtLeft = ({ bought, boughtUsed }: Omit<Pictures, "used">) => bought - boughtUsed;

/**
 * Whether this person can buy packs. With Razorpay's test keys only whoever runs the app can, because those hand out
 * pictures for no money. Real ones need an address people can write to about their payment.
 */
export function canBuyPacks(isAdmin: boolean) {
  if (!env.razorpay || !env.geminiApiKey || !env.picturesPerPerson) return false;
  return env.razorpayIsTest ? isAdmin : Boolean(env.contactEmail);
}

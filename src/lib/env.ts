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
  get geminiApiKey() {
    return process.env.GEMINI_API_KEY || null;
  },
  get geminiImageModel() {
    return process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3";
  },
  get rendersPerUserPerDay() {
    return Number(process.env.RENDERS_PER_USER_PER_DAY || 20);
  },
  get rendersTotalPerDay() {
    return Number(process.env.RENDERS_TOTAL_PER_DAY || 200);
  },
};

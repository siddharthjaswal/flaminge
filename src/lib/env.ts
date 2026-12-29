import "server-only";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Copy .env.example to .env.local and fill it in.`);
  return value;
}

export const env = {
  get supabaseUrl() {
    return required("SUPABASE_URL");
  },
  get supabasePublishableKey() {
    return required("SUPABASE_PUBLISHABLE_KEY");
  },
  get supabaseSecretKey() {
    return required("SUPABASE_SECRET_KEY");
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

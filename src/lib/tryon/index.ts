import "server-only";
import { env } from "../env";
import { geminiProvider } from "./gemini";
import { sampleProvider } from "./sample";
import type { TryOnProvider } from "./types";

/** The one place that decides which try-on model runs. Add FASHN or a self-hosted model here. */
export function tryOnProvider(): TryOnProvider {
  return env.geminiApiKey ? geminiProvider(env.geminiApiKey, env.geminiImageModel) : sampleProvider;
}

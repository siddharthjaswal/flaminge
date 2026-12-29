import "server-only";
import { GoogleGenAI } from "@google/genai";
import { env } from "./env";

export type Ratio = "1:1" | "9:16";

// See-through backgrounds only exist in v1beta. A picture takes 10 to 20 seconds, so 90 means it has hung.
const httpOptions = { apiVersion: "v1beta", timeout: 90_000 };
let client: GoogleGenAI | undefined;
const ai = () => (client ??= new GoogleGenAI({ apiKey: env.geminiApiKey!, httpOptions }));

const parts = (prompt: string, jpegs: Buffer[]) => [
  { type: "text" as const, text: prompt },
  ...jpegs.map((jpeg) => ({ type: "image" as const, mime_type: "image/jpeg", data: jpeg.toString("base64") })),
];

// `store: false` everywhere: don't keep people's photos on Google's side for later retrieval.

/** One picture with a see-through background. About $0.034, or $0.050 at 2K. */
export async function drawCutout(prompt: string, jpegs: Buffer[], ratio: Ratio, size: "1K" | "2K" = "1K") {
  const interaction = await ai().interactions.create({
    model: env.geminiImageModel,
    store: false,
    input: parts(prompt, jpegs),
    response_format: {
      type: "image",
      mime_type: "image/png",
      aspect_ratio: ratio,
      image_size: size,
      background: "transparent",
    } as { type: "image" }, // The SDK's types don't know about `background` yet.
  });
  const data = interaction.output_image?.data;
  if (!data) throw new Error("Gemini returned no image");
  return Buffer.from(data, "base64");
}

/** Someone is looking at a button while these run. The library keeps retrying for minutes, so stop waiting here. */
const PATIENCE_MS = 25_000;
function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout;
  const giveUp = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Gemini took too long")), PATIENCE_MS);
  });
  return Promise.race([work, giveUp]).finally(() => clearTimeout(timer));
}

/** Answers in JSON, from words alone or about some photos. Well under a cent. */
export async function askJson(
  prompt: string,
  jpegs: Buffer[],
  schema: object,
  model = env.geminiTextModel,
): Promise<unknown> {
  const work = ai().interactions.create({
    model,
    store: false,
    input: parts(prompt, jpegs),
    response_format: { type: "text", mime_type: "application/json", schema },
    // These are small questions, so a little thought is enough.
    generation_config: { thinking_level: "low" },
  });
  const interaction = await inTime(work);
  return JSON.parse(interaction.output_text ?? "");
}

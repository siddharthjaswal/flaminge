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

/** One picture with a see-through background. About $0.034. */
export async function drawCutout(prompt: string, jpegs: Buffer[], ratio: Ratio) {
  const interaction = await ai().interactions.create({
    model: env.geminiImageModel,
    store: false,
    input: parts(prompt, jpegs),
    response_format: {
      type: "image",
      mime_type: "image/png",
      aspect_ratio: ratio,
      image_size: "1K",
      background: "transparent",
    } as { type: "image" }, // The SDK's types don't know about `background` yet.
  });
  const data = interaction.output_image?.data;
  if (!data) throw new Error("Gemini returned no image");
  return Buffer.from(data, "base64");
}

/** Reads a photo and answers in JSON. About $0.0005. */
export async function readImage(prompt: string, jpeg: Buffer, schema: object): Promise<unknown> {
  const interaction = await ai().interactions.create({
    model: env.geminiTextModel,
    store: false,
    input: parts(prompt, [jpeg]),
    response_format: { type: "text", mime_type: "application/json", schema },
  });
  return JSON.parse(interaction.output_text ?? "");
}

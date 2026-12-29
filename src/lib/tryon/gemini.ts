import "server-only";
import { GoogleGenAI } from "@google/genai";
import { CATEGORIES } from "../categories";
import type { TryOnProvider, TryOnRequest } from "./types";

export function geminiProvider(apiKey: string, model: string): TryOnProvider {
  const ai = new GoogleGenAI({ apiKey });
  return {
    id: `gemini:${model}`,
    async tryOn(request) {
      const interaction = await ai.interactions.create({
        model,
        // Don't keep people's body photos on Google's side for later retrieval.
        store: false,
        input: [
          { type: "text", text: prompt(request) },
          image(request.person),
          ...request.garments.map((garment) => image(garment.image)),
        ],
        response_format: { type: "image", mime_type: "image/jpeg", aspect_ratio: "3:4", image_size: "1K" },
      });
      const data = interaction.output_image?.data;
      if (!data) throw new Error("Gemini returned no image");
      return Buffer.from(data, "base64");
    },
  };
}

function image(buffer: Buffer) {
  return { type: "image" as const, mime_type: "image/jpeg", data: buffer.toString("base64") };
}

function prompt({ garments }: TryOnRequest) {
  const list = garments
    .map((garment, i) => {
      const label = CATEGORIES.find((c) => c.value === garment.category)!.label.toLowerCase();
      return `Image ${i + 2}: ${label}.`;
    })
    .join("\n");
  return `Edit the photo in image 1 so the person is wearing the clothing from the other images.
Image 1: the person.
${list}

Keep the person's face, hair, skin tone, body shape, pose and the background exactly as they are in image 1. Do not slim, smooth or beautify them.
Copy each garment's colour, pattern, logo, neckline, sleeve length and hem faithfully. Ignore any hanger, mannequin, other person or background in the garment images.
Replace the clothing each item covers. Leave any clothing that isn't being replaced as it is.
Drape the clothes naturally on this body, with lighting that matches image 1. Show the full body. Output one photorealistic photo with no text or borders.`;
}

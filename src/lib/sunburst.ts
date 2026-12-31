import "server-only";
import { env } from "./env";
import type { Purpose, Ratio } from "./gemini";
import { noteAiCall, report } from "./monitor";

/**
 * OpenAI's GPT Image 2.5 Sunburst, which we reach through fal. As good as Gemini at dressing people, for about half the
 * price, but it takes twice as long. It only ever gets photos of someone who allowed it (`body_photo.on_openai`), and
 * anything it can't do goes to Gemini instead.
 */
const MODEL = "openai/gpt-image-2.5/sunburst/edit";
/** What a picture made from two or three photos costs, in millionths of a dollar, for when fal doesn't say. */
const USUAL_COST = 25_000;
type Size = [width: number, height: number];
const SIZES: Partial<Record<Ratio, Size>> = { "9:16": [1024, 1824], "16:9": [2048, 1152] };
const MOST_PHOTOS = 16;
/** A look takes about 30 seconds and four poses up to 60. Gemini may still need its turn after this. */
const PATIENCE_MS = 90_000;

type Job<T> = {
  purpose: Purpose;
  prompt: string;
  jpegs: Buffer[];
  ratio: Ratio;
  /** Low costs half as much as medium, and is as good at drawing a finished look again. High costs four times medium. */
  quality: "low" | "medium";
  /** Makes something of the see-through picture, or null when it isn't good enough. */
  finish: (picture: Buffer) => Promise<T | null>;
};

/** Null means it's Gemini's turn: this is switched off, didn't answer, refused, or made something we can't use. */
export async function bySunburst<T>({ purpose, prompt, jpegs, ratio, quality, finish }: Job<T>): Promise<T | null> {
  const size = SIZES[ratio];
  if (!env.falKey || !size || jpegs.length > MOST_PHOTOS) return null;
  try {
    const done = await finish(await draw({ purpose, prompt, jpegs, quality }, size));
    if (!done) throw new Error("The picture couldn't be used");
    return done;
  } catch (error) {
    await report(`${purpose} by OpenAI, so Gemini did it`, error);
    return null;
  }
}

async function draw({ purpose, prompt, jpegs, quality }: Pick<Job<unknown>, "purpose" | "prompt" | "jpegs" | "quality">, [width, height]: Size) {
  const started = Date.now();
  let cost: number | null = null;
  try {
    const response = await fetch(`${env.falUrl}/${MODEL}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Key ${env.falKey}`,
        // Without these, fal keeps what goes in and out for 90 days, and any file it makes for good. The privacy page counts on them.
        "x-fal-store-io": "0",
        "x-fal-object-lifecycle-preference": JSON.stringify({ expiration_duration_seconds: 3600 }),
      },
      body: JSON.stringify({
        prompt,
        image_urls: jpegs.map((jpeg) => `data:image/jpeg;base64,${jpeg.toString("base64")}`),
        image_size: { width, height },
        quality,
        background: "transparent",
        output_format: "png",
        sync_mode: true, // The picture comes back in the answer, instead of as a public link.
      }),
      signal: AbortSignal.timeout(PATIENCE_MS),
    });
    const answer = (await response.json().catch(() => null)) as Answer | null;
    // Only the kind of problem: the rest can repeat what was asked for.
    if (!response.ok) throw new Error(`fal answered ${response.status} ${kindOf(answer)}`.trim());
    const [, picture] = answer?.images?.[0]?.url?.match(/^data:image\/\w+;base64,([\w+/=]+)$/) ?? [];
    if (!picture) throw new Error("fal returned no image");
    cost = costOf(response.headers.get("x-fal-billable-units"));
    return Buffer.from(picture, "base64");
  } finally {
    await noteAiCall({ what: `${purpose}, by OpenAI`, ok: cost !== null, ms: Date.now() - started, cost: cost ?? 0 });
  }
}

/** For this model a unit is a dollar. */
function costOf(units: string | null) {
  const dollars = Number(units);
  return dollars > 0 && dollars < 1 ? Math.round(dollars * 1e6) : USUAL_COST;
}

type Answer = { images?: { url?: string }[]; detail?: string | { type?: string }[]; error_type?: string; type?: string };
const kindOf = (answer: Answer | null) =>
  (Array.isArray(answer?.detail) ? answer.detail[0]?.type : (answer?.error_type ?? answer?.type)) ?? "";

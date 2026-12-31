import "server-only";
import sharp, { type Sharp } from "sharp";
import { env } from "./env";
import type { Purpose, Ratio } from "./gemini";
import { noteAiCall, report } from "./monitor";
import { clearWall, pickWall, type Wall } from "./painted-wall";

/**
 * Meta's Muse Image: about a fifth of Gemini's price, and nearly as good at dressing people. It only ever gets photos
 * of someone who allowed it (`body_photo.on_meta`), and anything it can't do goes to Gemini instead.
 */

/** A flat cent for each picture, whatever goes in. From dev.meta.ai/docs/pricing-rate-limits on 31 December 2026. */
const COST = 10_000;
const SIZES: Partial<Record<Ratio, string>> = { "9:16": "1024x1824", "16:9": "2048x1152" };
const MOST_PHOTOS = 10;
/** It takes about 10 seconds. Someone is waiting, and Gemini may still need its turn after this. */
const PATIENCE_MS = 45_000;

/** It can't leave a background out, so it paints one that's easy to take away. */
export const painted = ({ name, hex }: Wall) =>
  `one flat, even ${name} (${hex}), like a digital colour fill: the same in every corner and in every gap between arms, legs and body, with no studio, gradient, floor or shadow`;

type Job<T> = {
  purpose: Purpose;
  prompt: (wall: Wall) => string;
  jpegs: Buffer[];
  ratio: Ratio;
  /** Makes something of the see-through picture, or null when it isn't good enough. */
  finish: (picture: Buffer) => Promise<T | null>;
};

/** Null means it's Gemini's turn: Meta is switched off, didn't answer, refused, or its picture couldn't be cut out. */
export async function onMeta<T>({ purpose, prompt, jpegs, ratio, finish }: Job<T>): Promise<T | null> {
  const size = SIZES[ratio];
  if (!env.metaApiKey || !size || jpegs.length > MOST_PHOTOS) return null;
  try {
    const wall = pickWall(await Promise.all(jpegs.map((jpeg) => pixels(sharp(jpeg).resize(96, 96, { fit: "inside" })))));
    const picture = await draw(purpose, nameOnce(prompt(wall)), jpegs, size);
    const seen = await pixels(sharp(picture));
    const cleared = clearWall(seen);
    if (!cleared) throw new Error("The backdrop couldn't be taken away");
    const { width, height } = seen;
    const done = await finish(await sharp(cleared, { raw: { width, height, channels: 4 } }).png().toBuffer());
    if (!done) throw new Error("The picture couldn't be cut out");
    return done;
  } catch (error) {
    await report(`${purpose} on Meta, so Gemini did it`, error);
    return null;
  }
}

async function pixels(image: Sharp) {
  const { data, info } = await image.flatten({ background: "#ffffff" }).toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Photos are called @Image1 and so on. Every mention counts towards the ten, so only the first is written that way. */
function nameOnce(prompt: string) {
  const named = new Set<string>();
  return prompt.replace(/\b[Ii]mage (\d+)/g, (mention, n: string) => {
    if (named.has(n)) return mention;
    named.add(n);
    return `@Image${n}`;
  });
}

async function draw(purpose: Purpose, prompt: string, jpegs: Buffer[], size: string) {
  const started = Date.now();
  let ok = false;
  try {
    const response = await fetch(`${env.metaApiUrl}/images/edits`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.metaApiKey}` },
      body: JSON.stringify({
        model: env.metaImageModel,
        prompt,
        images: jpegs.map((jpeg) => ({ image_url: `data:image/jpeg;base64,${jpeg.toString("base64")}` })),
        size,
        output_format: "png",
      }),
      signal: AbortSignal.timeout(PATIENCE_MS),
    });
    const answer = (await response.json().catch(() => null)) as { data?: { b64_json?: string }[]; error?: { code?: string } } | null;
    // Only the code: the message can repeat what was asked for.
    if (!response.ok) throw new Error(`Meta answered ${response.status} ${answer?.error?.code ?? ""}`.trim());
    const picture = answer?.data?.[0]?.b64_json;
    if (!picture) throw new Error("Meta returned no image");
    ok = true;
    return Buffer.from(picture, "base64");
  } finally {
    await noteAiCall({ what: `${purpose}, by Meta`, ok, ms: Date.now() - started, cost: ok ? COST : 0 });
  }
}

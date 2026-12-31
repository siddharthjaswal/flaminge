import "server-only";
import sharp, { type Sharp } from "sharp";
import { env } from "./env";
import type { Purpose, Ratio } from "./gemini";
import { noteAiCall, report } from "./monitor";
import { clearWall, pickWall, type Wall } from "./painted-wall";

/**
 * Meta's Muse Image: about a fifth of Gemini's price, and nearly as good at dressing people. We reach it through fal,
 * because Meta doesn't answer servers everywhere, ours in Finland included. It only ever gets photos of someone who
 * allowed it (`body_photo.on_meta`), and anything it can't do goes to Gemini instead.
 */

/** A flat cent for each picture, whatever goes in. From fal.ai/models/meta/muse-image-2/edit on 31 December 2026. */
const COST = 10_000;
type Size = [width: number, height: number];
const SIZES: Partial<Record<Ratio, Size>> = { "9:16": [1024, 1824], "16:9": [2048, 1152] };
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

/** Null means it's Gemini's turn: this is switched off, didn't answer, refused, or its picture couldn't be cut out. */
export async function onMeta<T>({ purpose, prompt, jpegs, ratio, finish }: Job<T>): Promise<T | null> {
  const size = SIZES[ratio];
  if (!env.falKey || !size || jpegs.length > MOST_PHOTOS) return null;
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

async function draw(purpose: Purpose, prompt: string, jpegs: Buffer[], [width, height]: Size) {
  const started = Date.now();
  let ok = false;
  try {
    const response = await fetch(`${env.falUrl}/${env.falImageModel}`, {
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
    ok = true;
    return Buffer.from(picture, "base64");
  } finally {
    await noteAiCall({ what: `${purpose}, by Meta`, ok, ms: Date.now() - started, cost: ok ? COST : 0 });
  }
}

type Answer = { images?: { url?: string }[]; detail?: string | { type?: string }[]; error_type?: string; type?: string };
const kindOf = (answer: Answer | null) =>
  (Array.isArray(answer?.detail) ? answer.detail[0]?.type : (answer?.error_type ?? answer?.type)) ?? "";

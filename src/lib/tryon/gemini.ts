import "server-only";
import { inWords, typeOf } from "../clothing-types";
import { RELIGHT, STAND_ALONE, WEAR_EXTRAS } from "../cutouts";
import { drawCutout } from "../gemini";
import { trimCutout } from "../images";
import { onMeta, painted } from "../muse";
import type { TryOnProvider, TryOnRequest } from "./types";

const AS_THEY_ARE =
  "Keep the person's face, expression, hair, skin tone, body shape and pose exactly as they are in image 1. Do not slim, smooth or beautify them.";
const SAME_PERSON =
  "Keep the person's face, hair, skin tone and body shape exactly as they are in image 1, so that anyone who knows them would recognise them at once. Do not slim, smooth or beautify them.";

const CUT_OUT =
  "Then cut the person out: remove the background, the floor and any shadow on it, so everything around them is fully transparent.";

/** Meta makes the look when it's allowed to and can, and Gemini when not. */
export const geminiProvider = (model: string): TryOnProvider => ({
  // The number goes up when old looks should be made again. That costs everyone a picture, so small gains can wait.
  // Meta isn't in it: a look is the same look whoever drew it, and nobody should pay for it twice.
  id: `gemini:${model}:2`,
  async tryOn(request) {
    const jpegs = [request.person, ...request.garments.map((g) => g.image)];
    const cheaper =
      request.metaAllowed &&
      (await onMeta({
        purpose: "Try-ons",
        prompt: (wall) =>
          prompt(request, `Whatever is on their feet stays on, unless other footwear is listed.\nThen replace the background: fill everything around the person with ${painted(wall)}.`),
        jpegs,
        ratio: "9:16",
        finish: async (picture) => ((await trimCutout(picture)) ? picture : null),
      }));
    return cheaper || drawCutout("Try-ons", prompt(request, CUT_OUT), jpegs, "9:16");
  },
});

function prompt({ garments, pose }: TryOnRequest, background: string) {
  const list = garments
    .map((garment, i) => [`Image ${i + 2}: ${garment.words ?? inWords(garment)}.`, typeOf(garment.type)?.cut].filter(Boolean).join(" "))
    .join("\n");
  return `Edit the photo in image 1 so the person is wearing the clothing from the other images.
Image 1: the person.
${list}

${pose ? `${SAME_PERSON}\nGive them a new, natural pose, like a photo in a fashion magazine: ${pose}. Most of the face stays in view, and nothing but their own arms and hands is in front of the clothes.` : AS_THEY_ARE}
Copy each garment's colour, pattern, logo, neckline, sleeve length and hem faithfully. Ignore any hanger, mannequin, other person or background in the garment images.
Replace the clothing each item covers. Leave any clothing that isn't being replaced as it is.
Drape the clothes naturally on this body, each with the fit it was made to have: loose stays loose, and long stays long. ${garments.some((g) => g.category === "accessory") ? `${WEAR_EXTRAS} ` : ""}${RELIGHT}
${background} ${STAND_ALONE}`;
}

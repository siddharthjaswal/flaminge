import "server-only";
import { inWords, typeOf } from "../clothing-types";
import { RELIGHT, STAND_ALONE, WEAR_EXTRAS } from "../cutouts";
import { drawCutout } from "../gemini";
import type { TryOnProvider, TryOnRequest } from "./types";

export const geminiProvider = (model: string): TryOnProvider => ({
  // The number goes up when old looks should be made again. That costs everyone a picture, so small gains can wait.
  id: `gemini:${model}:2`,
  tryOn: (request) => drawCutout("Try-ons", prompt(request), [request.person, ...request.garments.map((g) => g.image)], "9:16"),
});

function prompt({ garments }: TryOnRequest) {
  const list = garments
    .map((garment, i) => [`Image ${i + 2}: ${inWords(garment)}.`, typeOf(garment.type)?.cut].filter(Boolean).join(" "))
    .join("\n");
  return `Edit the photo in image 1 so the person is wearing the clothing from the other images.
Image 1: the person.
${list}

Keep the person's face, expression, hair, skin tone, body shape and pose exactly as they are in image 1. Do not slim, smooth or beautify them.
Copy each garment's colour, pattern, logo, neckline, sleeve length and hem faithfully. Ignore any hanger, mannequin, other person or background in the garment images.
Replace the clothing each item covers. Leave any clothing that isn't being replaced as it is.
Drape the clothes naturally on this body, each with the fit it was made to have: loose stays loose, and long stays long. ${garments.some((g) => g.category === "accessory") ? `${WEAR_EXTRAS} ` : ""}${RELIGHT}
Then cut the person out: remove the background, the floor and any shadow on it, so everything around them is fully transparent. ${STAND_ALONE}`;
}

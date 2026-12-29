import "server-only";
import { CATEGORIES, type Category } from "./categories";
import { drawCutout } from "./gemini";

const HANGS: Record<Category, string> = {
  top: "It hangs from the shoulders, sleeves falling naturally at the sides, with the inside back of the neck visible.",
  bottom: "It hangs from the waistband, which is level at the top, with the legs or skirt falling straight down.",
  one_piece: "It hangs from the shoulders and falls to its full length, with the inside back of the neck visible.",
  outerwear: "It hangs from the shoulders, sleeves falling naturally at the sides, with the inside back of the neck visible.",
  shoes: "Show the pair side by side, toes towards the viewer and turned slightly to one side, standing level.",
};

/** Turns any snapshot of a garment into a flat, front-on picture of just the cloth. */
export function cutOutGarment(photo: Buffer, category: Category) {
  const what = CATEGORIES.find((c) => c.value === category)!;
  return drawCutout(
    `Turn this photo into a product cut-out for a digital wardrobe. The garment is the main ${what.label.toLowerCase()} in the photo (${what.example.toLowerCase()} or similar).
Show only that garment, seen straight from the front and perfectly upright, as if worn by an invisible person. ${HANGS[category]}
Correct the camera angle so its proportions are true, smooth out creases from lying down or folding, and give it gentle natural volume with soft folds so it looks like real cloth.
Keep its real colour, fabric, pattern, print, logo, buttons, collar, sleeve length and hem exactly. Don't add or invent details. If part of it is out of the frame, complete it simply.
No person, mannequin, hanger, other objects, shadow or text. The whole garment is inside the frame with a small margin. The background is fully transparent.`,
    [photo],
    "1:1",
  );
}

/** Used for try-ons too, so you look the same in your photo and in your looks. */
export const RELIGHT =
  "Relight the whole person, skin and clothes alike, as if they stood in soft, neutral daylight, removing any colour cast from the original photo's lighting.";
export const STAND_ALONE =
  "Show them head to toe, filling the height of the frame with a small margin. Output one photorealistic picture with no text or borders.";

export function cutOutPerson(photo: Buffer) {
  return drawCutout(
    `Cut the person out of this photo: remove the background, the floor and any shadow, so everything around them is fully transparent.
Keep the person exactly as they are: same face, expression, hair, skin tone, body shape, pose, clothes and shoes. Do not slim, smooth or beautify them.
${RELIGHT}
${STAND_ALONE}`,
    [photo],
    "9:16",
  );
}

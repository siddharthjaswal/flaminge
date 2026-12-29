import "server-only";
import { CATEGORIES, onShelf, type Category } from "./categories";
import { inWords, typeOf, type Kind } from "./clothing-types";
import { askJson, drawCutout } from "./gemini";
import { clearBackdrop, normaliseImage } from "./images";

const HANGS: Record<Category, string> = {
  top: "It hangs from the shoulders, sleeves falling naturally at the sides, with the inside back of the neck visible.",
  bottom: "It hangs from the waistband, which is level at the top, with the legs or skirt falling straight down.",
  one_piece: "It hangs from the shoulders and falls to its full length, with the inside back of the neck visible.",
  outerwear: "It hangs from the shoulders, sleeves falling naturally at the sides, with the inside back of the neck visible.",
  accessory:
    "Show it on its own the way a shop would, front-on, upright and whole. It isn't being worn, and nothing holds it.",
  shoes: "Show the pair side by side, toes towards the viewer and turned slightly to one side, standing level.",
};

/** With a type there's no need to list examples. Without one, they say what the category covers. */
function whichPiece(kind: Kind) {
  const type = typeOf(kind.type);
  if (type) return `the ${inWords(kind)} in the photo`;
  const what = CATEGORIES.find((c) => c.value === kind.category)!;
  return `the main ${what.label.toLowerCase()} in the photo (${what.example.toLowerCase()} or similar)`;
}
const hangs = (kind: Kind) => [HANGS[kind.category], typeOf(kind.type)?.cut].filter(Boolean).join(" ");

/** Turns any snapshot of a garment into a flat, front-on picture of just the cloth. */
export function cutOutGarment(photo: Buffer, kind: Kind) {
  return drawCutout(
    "Cut-outs",
    `Turn this photo into a product cut-out for a digital wardrobe. The garment is ${whichPiece(kind)}.
Show only that piece, seen straight from the front and perfectly upright${onShelf(kind.category) ? "" : ", as if worn by an invisible person"}. ${hangs(kind)}
Correct the camera angle so its proportions are true, smooth out creases from lying down or folding, and give it gentle natural volume with soft folds so it looks like real cloth.
Keep its real colour, fabric, pattern, print, logo, buttons, collar, sleeve length and hem exactly. Don't add or invent details. If part of it is out of the frame, complete it simply.
No person, mannequin, hanger, other objects, shadow or text. The whole garment is inside the frame with a small margin. The background is fully transparent.`,
    [photo],
    "1:1",
  );
}

/**
 * The free way: a shop's photo often shows the piece front-on against plain paper already, so there is
 * nothing to redraw. Null when it doesn't, or the result isn't clean, and then the AI draws it as usual.
 */
export async function cutOutPlain(photo: Buffer, kind: Kind) {
  const cutout = await clearBackdrop(photo);
  if (!cutout) return null;
  const { ready, clean } = (await askJson(
    "Checking cut-outs",
    `Image 1 is a photo of ${inWords(kind)}. Image 2 is the same photo with its backdrop taken away.
ready: true if image 1 already looks like a good shop picture of just that piece: seen straight from the front, upright, whole, neatly shaped as if worn or laid flat, with nobody wearing it and no hanger, stand, props or text. Footwear may be a pair seen from the side or at an angle.
clean: true if image 2 shows the whole piece with nothing missing, no holes where cloth should be, and no leftover backdrop, shadow or halo around it.`,
    [photo, await normaliseImage(cutout, "#ff5fa8")],
    {
      type: "object",
      properties: { ready: { type: "boolean" }, clean: { type: "boolean" } },
      required: ["ready", "clean"],
    },
  )) as Record<string, unknown>;
  return ready === true && clean === true ? cutout : null;
}

/** A 2K picture has room for four pieces, each as sharp as one made alone. */
export const PER_SHEET = 4;
const PLACES = ["top left", "top right", "bottom left", "bottom right"];

/** Three or four pieces in one picture, laid out two by two. `splitSheet` takes them apart again. */
export function cutOutSheet(pieces: (Kind & { photo: Buffer })[]) {
  const list = pieces.map((kind, i) => `Image ${i + 1}, ${PLACES[i]}: ${whichPiece(kind)}. ${hangs(kind)}`);
  const empty = PLACES.slice(pieces.length).map((place) => `Leave the ${place} quarter empty. `);
  return drawCutout(
    "Cut-outs, four at once",
    `Turn these photos into product cut-outs for a digital wardrobe, in one picture laid out as a grid of two by two. Each image shows one garment:
${list.join("\n")}
${empty.join("")}Show only the garments, each seen straight from the front and perfectly upright. Clothes look as if worn by an invisible person. Footwear and accessories stand or lie on their own. Each one is whole, fills its own quarter and keeps a wide empty margin around it, so none touches or crosses into another quarter.
Correct the camera angle so proportions are true, smooth out creases from lying down or folding, and give each gentle natural volume with soft folds so it looks like real cloth.
Keep each garment's real colour, fabric, pattern, print, logo, buttons, collar, sleeve length and hem exactly. Don't add or invent details, and don't mix details between garments. If part of one is out of the frame, complete it simply.
No people, mannequins, hangers, other objects, lines, shadows or text. The background is fully transparent.`,
    pieces.map((p) => p.photo),
    "1:1",
    "2K",
  );
}

/**
 * Whether a cut-out from a sheet really shows the garment in this photo. The model can swap two around or
 * mix them up. Asked about one pair at a time, because it loses count when it sees them all at once.
 */
export async function isSameGarment(photo: Buffer, cutout: Buffer) {
  const { same, clean } = (await askJson(
    "Checking cut-outs",
    `Image 1 is a photo of a garment. Image 2 is meant to be a clean cut-out of that same garment.
same: true if both show the same garment, with the same type, colour, pattern, print, collar and sleeve length. Creases, angle, lighting, folding and what's around it don't matter. False if it's a different garment.
clean: true if image 2 shows one whole garment, or one pair of shoes, and nothing else. False if it's chopped off, or there's a person, a hanger or part of another garment.`,
    [photo, await normaliseImage(cutout)],
    {
      type: "object",
      properties: { same: { type: "boolean" }, clean: { type: "boolean" } },
      required: ["same", "clean"],
    },
  )) as Record<string, unknown>;
  return same === true && clean === true;
}

/** Said only when there are any, so other try-ons aren't distracted by it. */
export const WEAR_EXTRAS =
  "Accessories go where they are worn, at their true size: sunglasses on the face, a watch on the wrist, a belt at the waist, a bag in the hand or on the shoulder, jewellery in its place. If sunglasses are worn, everything else about the face stays the same.";

/** Used for try-ons too, so you look the same in your photo and in your looks. */
export const RELIGHT =
  "Relight the whole person, skin and clothes alike, as if they stood in soft, neutral daylight, removing any colour cast from the original photo's lighting.";
export const STAND_ALONE =
  "Show them head to toe, filling the height of the frame with a small margin. Output one photorealistic picture with no text or borders.";

export function cutOutPerson(photo: Buffer) {
  return drawCutout(
    "Cut-outs",
    `Cut the person out of this photo: remove the background, the floor and any shadow, so everything around them is fully transparent.
Keep the person exactly as they are: same face, expression, hair, skin tone, body shape, pose, clothes and shoes. Do not slim, smooth or beautify them.
${RELIGHT}
${STAND_ALONE}`,
    [photo],
    "9:16",
  );
}

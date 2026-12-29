import "server-only";
import { drawCutout } from "./gemini";
import { normaliseImage, splitFigures } from "./images";
import { VIEWS, type ViewKind } from "./views";

const FIGURES: Record<ViewKind, string> = {
  turn: `the same standing person as the camera walks around them, each turned a little further to the same side:
1. three-quarter view from the front
2. exact side view, in profile
3. three-quarter view from behind, with the face turned away
4. straight from behind
For the back of the clothes, continue the same fabric, colour and pattern in the simplest way. Don't invent logos, prints or details there.`,
  poses: `the same person in four natural, relaxed poses:
1. walking towards us
2. standing with one hand on the hip
3. standing with both hands in the pockets, or loosely clasped if the clothes have none, looking to the side
4. sitting on a simple wooden stool, knees together`,
};

/** Four new views of a finished look, in the order `VIEWS` names them. */
export async function drawViews(kind: ViewKind, look: Buffer) {
  const sheet = await drawCutout(
    "Views and poses",
    `The image shows a person in an outfit. Make one picture with exactly four full-body figures side by side in one row, from left to right: ${FIGURES[kind]}

Keep the face, hair, body shape, skin tone, shoes and every detail of the clothes the same in each. Do not slim, smooth or beautify them.
All four are at the same scale, head to toe, standing on the same level, and nearly fill the height of the picture. Leave a wide empty gap between them so no two touch or overlap.
Soft, neutral daylight. Photorealistic. The background is fully transparent, with no floor, shadow, lines, numbers or text.`,
    // Pale grey, so white shoes don't vanish into it.
    [await normaliseImage(look, "#dcd8d2")],
    "16:9",
  );
  const count = VIEWS[kind].names.length;
  const figures = await splitFigures(sheet, count);
  if (figures.length !== count) throw new Error("The figures couldn't be told apart");
  return figures;
}

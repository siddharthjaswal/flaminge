import "server-only";
import { drawCutout } from "./gemini";
import { normaliseImage, splitFigures } from "./images";
import { POSES, type PoseId } from "./poses";
import type { ViewKind } from "./views";

const ALL_ROUND = `the same standing person as the camera walks around them, each turned a little further to the same side:
1. three-quarter view from the front
2. exact side view, in profile
3. three-quarter view from behind, with the face turned away
4. straight from behind
For the back of the clothes, continue the same fabric, colour and pattern in the simplest way. Don't invent logos, prints or details there.`;

const posed = (poses: PoseId[]) => `the same person in four natural, relaxed poses, like photos in a fashion magazine:
${poses.map((id, i) => `${i + 1}. ${POSES.find((pose) => pose.id === id)!.how}`).join("\n")}
Most of the face stays in view in each, and nothing but their own arms and hands is in front of the clothes.`;

/** Four new views of a finished look: in the order `VIEWS` names them, or in these poses. */
export async function drawViews(kind: ViewKind, look: Buffer, poses: PoseId[]) {
  const sheet = await drawCutout(
    "Views and poses",
    `The image shows a person in an outfit. Make one picture with exactly four full-body figures side by side in one row, from left to right: ${kind === "poses" ? posed(poses) : ALL_ROUND}

Keep the face, hair, body shape, skin tone, shoes and every detail of the clothes the same in each. Do not slim, smooth or beautify them.
All four are at the same scale, head to toe, standing on the same level, and nearly fill the height of the picture. Leave a wide empty gap between them so no two touch or overlap.
Soft, neutral daylight. Photorealistic. The background is fully transparent, with no floor, shadow, lines, numbers or text.`,
    // Pale grey, so white shoes don't vanish into it.
    [await normaliseImage(look, "#dcd8d2")],
    "16:9",
  );
  const figures = await splitFigures(sheet, 4);
  if (figures.length !== 4) throw new Error("The figures couldn't be told apart");
  return figures;
}

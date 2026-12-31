import "server-only";
import { drawCutout } from "./gemini";
import { normaliseImage, splitFigures } from "./images";
import { POSES, type PoseId } from "./poses";
import { bySunburst } from "./sunburst";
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

const REACTIONS = `the same person reacting, as for chat stickers, with big, warm, playful expressions:
1. laughing out loud, eyes creased, one hand on the chest
2. blowing a kiss, one hand by the lips
3. thumbs up, with a wide grin
4. palms pressed together in a namaste, smiling`;

const prompt = (kind: ViewKind, poses: PoseId[]) =>
  `The image shows a person in an outfit. Make one picture with exactly four ${kind === "stickers" ? "figures side by side in one row, each shown from the waist up" : "full-body figures side by side in one row"}, from left to right: ${kind === "poses" ? posed(poses) : kind === "stickers" ? REACTIONS : ALL_ROUND}

Keep the face, hair, body shape, skin tone, shoes and every detail of the clothes the same in each. Do not slim, smooth or beautify them.
${kind === "stickers" ? "All four are at the same scale, with the whole head and both hands in the picture. Draw them small, about half the height of the picture, so that the empty space between two neighbours is half as wide as a person." : "All four are at the same scale, head to toe, standing on the same level, and nearly fill the height of the picture."} Leave a wide empty gap between them so no two touch or overlap.
Soft, neutral daylight. Photorealistic. The background is fully transparent, with no floor, shadow, lines, numbers or text.`;

/** Four new pictures of a finished look: in the order `VIEWS` names them, or in these poses. */
export async function drawViews(kind: ViewKind, look: Buffer, poses: PoseId[], openaiAllowed: boolean) {
  // Pale grey, so white shoes don't vanish into it.
  const job = { prompt: prompt(kind, poses), jpegs: [await normaliseImage(look, "#dcd8d2")] };
  const apart = async (sheet: Buffer) => {
    const figures = await splitFigures(sheet, 4);
    return figures.length === 4 ? figures : null;
  };
  const cheaper = openaiAllowed && (await bySunburst({ ...job, purpose: "Views and poses", ratio: "16:9", quality: "low", finish: apart }));
  if (cheaper) return cheaper;
  const figures = await apart(await drawCutout("Views and poses", job.prompt, job.jpegs, "16:9"));
  if (!figures) throw new Error("The figures couldn't be told apart");
  return figures;
}

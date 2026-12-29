import "server-only";
import { inWords, typeOf, type Kind } from "./clothing-types";
import { WEAR_EXTRAS } from "./cutouts";
import { drawCutout } from "./gemini";
import { trimCutout } from "./images";
import { occasionName, type Occasion } from "./occasions";

export type Dressed = { person: Buffer; /** In centimetres, if they said. */ height: number | null; garments: (Kind & { image: Buffer; name: string })[] };

const ORDER = ["first", "second", "third"];
const MOOD: Record<Occasion, string> = {
  everyday: "hanging out on an ordinary day",
  work: "colleagues before a big day at work",
  date: "dressed up for a night out",
  party: "arriving at a party",
  wedding: "guests at a wedding",
  festival: "celebrating a festival together",
  travel: "setting off on a trip",
};

/** Two or three people in one picture, each in their own clothes. */
export async function drawTogether(occasion: Occasion, people: Dressed[]) {
  const images: Buffer[] = [];
  const add = (image: Buffer) => images.push(image);
  const faces = people.map(({ person }, i) => `Image ${add(person)} is the ${ORDER[i]} person.`);
  const clothes = people.map(({ garments }, i) => {
    const list = garments.map((g) => [`the ${inWords(g)} in image ${add(g.image)}`, typeOf(g.type)?.cut].filter(Boolean).join(". "));
    return `The ${ORDER[i]} person wears ${list.join(" and ")}.`;
  });
  const sheet = await drawCutout(
    "Group looks",
    `Make one photo of ${people.length === 2 ? "two" : "three"} friends together: ${MOOD[occasion]}. The occasion is ${occasionName(occasion).toLowerCase()}.
${faces.join("\n")}
Keep each person's own face, expression, hair, skin tone and body shape exactly. Never blend two people, and don't slim, smooth or beautify anyone.
${clothes.join("\n")}
Copy each garment's colour, pattern, logo, neckline, sleeve length and hem faithfully, and never give one person's clothes to another. Ignore anyone else, and any hanger or background, in the clothing images. Leave whatever isn't being replaced as it is.${people.some((p) => p.garments.some((g) => g.category === "accessory")) ? ` ${WEAR_EXTRAS}` : ""}
They stand side by side in the order given, close and relaxed, with an arm around each other where it looks natural, facing the camera, ${people.every((p) => p.height) ? `with their true heights next to each other: ${people.map((p, i) => `the ${ORDER[i]} person is ${Math.round(p.height!)} cm`).join(", ")}.` : "at believable relative heights."}
Show everyone head to toe, filling the height of the frame with a small margin. Soft, neutral daylight. Photorealistic. The background is fully transparent, with no floor, shadow, border or text.`,
    images,
    "1:1",
  );
  const picture = await trimCutout(sheet);
  if (!picture) throw new Error("The background wasn't see-through");
  return picture;
}

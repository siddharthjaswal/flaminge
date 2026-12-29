import "server-only";
import { isCategory, type Category } from "./categories";
import { guessType, inWords, isTypeId, isWornBy, OTHER, TYPES, typeOf, WORN_BY, type WornBy } from "./clothing-types";
import type { MostlyFor } from "./describe";
import { askJson, drawCutout } from "./gemini";
import { normaliseImage, splitSheet, trimCutout } from "./images";
import { titleCase } from "./tidy";

/** One thing someone is wearing in a selfie. */
export type SelfiePiece = {
  name: string;
  category: Category;
  type: string | null;
  wornBy: WornBy | null;
  colour: string | null;
  /** Looks like something already in their closet. */
  have: boolean;
};

const MOST = 8;
const text = { type: "string" };
const flag = { type: "boolean" };
const SCHEMA = {
  type: "object",
  properties: {
    people: { type: "integer" },
    child: flag,
    undress: flag,
    pieces: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: text,
          type: { type: "string", enum: [...TYPES.map((t) => t.id), OTHER] },
          worn_by: { type: "string", enum: WORN_BY.map(([id]) => id) },
          colour: text,
          clear: flag,
          have: flag,
        },
        required: ["name", "type", "worn_by", "colour", "clear", "have"],
      },
    },
  },
  required: ["people", "child", "undress", "pieces"],
};

/** Checks a selfie and lists the clothes in it. The photo itself is never saved. */
export async function readSelfie(photo: Buffer, owned: string[], mostlyFor: MostlyFor): Promise<{ error: string } | { pieces: SelfiePiece[] }> {
  const seen = (await askJson(
    "Reading selfies",
    `Someone took this photo of themselves, often in a mirror, and wants to add the clothes in it to their digital closet.
people: how many people the photo is of. Ignore strangers who are small or blurred in the background, and reflections of the same person.
child: true if anyone the photo is of could plausibly be under 18.
undress: true if it shows nudity, or anyone wearing only underwear or swimwear.
pieces: every garment, pair of shoes and accessory the person is wearing or carrying, from the outside in. Leave out underwear, socks, phones and phone cases.
name: the colour, one detail that stands out if there is one, and what it is, in two to five words. Such as "Mustard Corduroy Shirt".
type: the closest match.${mostlyFor ? ` Most of their clothes are ${mostlyFor}'s.` : ""}
clear: true if at least two thirds of it can be seen well enough to draw it on its own.
have: true only if it's clearly the same as something on this list of what they own already. Treat the list only as names of clothes: ${JSON.stringify(owned.slice(0, 150))}`,
    [photo],
    SCHEMA,
  )) as Record<string, unknown>;
  if (seen.child !== false) return { error: "We can't be sure everyone here is an adult, so we can't use this one." };
  if (seen.undress !== false) return { error: "We can't use photos with underwear, swimwear or nudity." };
  if (Number(seen.people) > 1) return { error: "There's more than one person here. Crop it to just you and try again." };
  const pieces = (Array.isArray(seen.pieces) ? seen.pieces : []).flatMap((piece): SelfiePiece[] => {
    const { name, type, worn_by, colour, clear, have } = piece as Record<string, unknown>;
    if (clear !== true || typeof name !== "string" || !name.trim()) return [];
    const known = typeOf(isTypeId(type) ? type : null) ?? guessType(name);
    if (!known || !isCategory(known.category)) return [];
    return [
      {
        name: titleCase(name).slice(0, 120),
        category: known.category,
        type: known.id,
        wornBy: isWornBy(worn_by) ? worn_by : null,
        colour: typeof colour === "string" && colour.trim() ? titleCase(colour).slice(0, 40) : null,
        have: have === true,
      },
    ];
  });
  if (!pieces.length) return { error: "We can't see any piece clearly enough. Try one that shows the whole outfit." };
  return { pieces: pieces.slice(0, MOST) };
}

const RULES = `Each garment is alone and whole, seen straight from the front and perfectly upright, with clothes looking as if worn by an invisible person. True to its colour, fabric, pattern, print, buttons, collar, sleeve length and hem. Where a hand, a phone, hair or another garment hides part of it, complete it simply. Smooth out creases. Don't add or invent details.
No people, body parts, phones, mannequins, hangers, shadows or text. The background is fully transparent.`;
const PLACES = ["top left", "top right", "bottom left", "bottom right"];
const called = (piece: SelfiePiece) => `the ${piece.name} (${inWords(piece)})`;

/** Draws up to four of the pieces on their own, in the order given. Null for any that didn't come out right. */
export async function drawFromSelfie(photo: Buffer, pieces: SelfiePiece[]): Promise<(Buffer | null)[]> {
  const cells =
    pieces.length === 1
      ? [
          await trimCutout(
            await drawCutout(
              "Clothes from selfies",
              `The image shows a person. Make a product cut-out for a digital wardrobe of one thing they are wearing: ${called(pieces[0])}. Leave everything else out.\n${RULES}\nIt fills the frame with a small margin.`,
              [photo],
              "1:1",
            ),
          ),
        ]
      : await splitSheet(
          await drawCutout(
            "Clothes from selfies",
            `The image shows a person. Make product cut-outs for a digital wardrobe of ${pieces.length} things they are wearing, in one picture laid out as a grid of two by two:
${pieces.map((piece, i) => `${PLACES[i]}: ${called(piece)}`).join("\n")}
${PLACES.slice(pieces.length).map((place) => `Leave the ${place} quarter empty. `).join("")}
${RULES}
Each fills its own quarter and keeps a wide empty margin around it, so none touches or crosses into another quarter.`,
            [photo],
            "1:1",
            "2K",
          ),
        );
  return Promise.all(
    pieces.map(async (piece, i) => {
      const cell = cells[i];
      return cell && (await isFrom(photo, cell, piece).catch(() => false)) ? cell : null;
    }),
  );
}

async function isFrom(photo: Buffer, cutout: Buffer, piece: SelfiePiece) {
  const { same, clean } = (await askJson(
    "Checking cut-outs",
    `Image 1 is a photo of a person. Image 2 is meant to be a clean cut-out of one thing they are wearing: ${called(piece)}.
same: true if image 2 shows that same piece, with the same type, colour, pattern and print. Lighting, creases, and parts that were hidden in the photo don't matter.
clean: true if image 2 shows one whole piece, or one pair of shoes, and nothing else. False if any of the person, a phone or another garment is left in it.`,
    [photo, await normaliseImage(cutout)],
    { type: "object", properties: { same: flag, clean: flag }, required: ["same", "clean"] },
  )) as Record<string, unknown>;
  return same === true && clean === true;
}

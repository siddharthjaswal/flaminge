import "server-only";
import { askJson } from "./gemini";

/** Looks at a photo before it is saved. Returns why it can't be used, or null when it's fine. */
type Verdict = string | null;

const PERSON_PROMPT = `You check photos for a clothing try-on app that is only for adults. Someone uploads a full-body photo of themselves. Look only at what is visible, and don't try to work out who anyone is.
people: how many people the photo is of. Ignore strangers who are small, blurred or far in the background, and mirror reflections of the same person.
age: "adult" if every person the photo is of is clearly a grown adult. "child" if any of them looks under 18. "unsure" if any could plausibly be under 18.
undress: "none" for everyday, sports, formal or traditional clothes, including sleeveless tops, shorts and sarees. "swim_or_underwear" for swimwear, underwear, lingerie or a bare chest. "nude" for exposed genitals, buttocks or female nipples, or sexual content.
source: "photo" for an ordinary photo or selfie. "published" if it is a picture of a screen, poster, magazine or advert, or has an agency watermark or credit. "drawing" for a drawing, cartoon, doll or statue. A logo wall behind someone is still an ordinary photo.`;

const PERSON_SCHEMA = {
  type: "object",
  properties: {
    people: { type: "integer" },
    age: { type: "string", enum: ["adult", "unsure", "child"] },
    undress: { type: "string", enum: ["none", "swim_or_underwear", "nude"] },
    source: { type: "string", enum: ["photo", "published", "drawing"] },
  },
  required: ["people", "age", "undress", "source"],
};

/** For the photo people try clothes on. It can't tell whether it's really them: that's what the promise is for. */
export async function screenPerson(photo: Buffer): Promise<Verdict> {
  const seen = (await askJson("Checking photos", PERSON_PROMPT, [photo], PERSON_SCHEMA)) as Record<string, unknown>;
  if (seen.age === "child") return "Flamingle is only for adults, so we can't use a photo with a child in it.";
  if (seen.undress === "nude") return "We can't use photos with nudity.";
  if (seen.undress === "swim_or_underwear") return "Use a photo in everyday clothes, not swimwear or underwear.";
  if (seen.people === 0) return "We can't see a person in this photo. Use one of you, head to toe.";
  if (Number(seen.people) > 1) return "There's more than one person here. Use a photo of only you.";
  if (seen.source === "published") return "This looks like a picture from a screen, poster or magazine. Use a photo of you.";
  if (seen.source === "drawing") return "This looks like a drawing. Use a photo of you.";
  if (seen.age === "unsure") {
    return "We can't be sure this shows an adult. If it's you and you're over 18, try a clearer, closer photo.";
  }
  // Anything unexpected means the check didn't really happen.
  if (seen.age !== "adult" || seen.undress !== "none" || seen.people !== 1) throw new Error("Unclear answer");
  return null;
}

/** For a selfie someone takes clothes from. It isn't kept, so it only has to be safe to work with. */
export async function screenSelfie(photo: Buffer): Promise<Verdict> {
  const seen = (await askJson("Checking photos", PERSON_PROMPT, [photo], PERSON_SCHEMA)) as Record<string, unknown>;
  if (seen.age === "child" || seen.age === "unsure") return "We can't be sure everyone here is an adult, so we can't use this one.";
  if (seen.undress === "nude" || seen.undress === "swim_or_underwear") {
    return "We can't use photos with underwear, swimwear or nudity.";
  }
  if (Number(seen.people) > 1) return "There's more than one person here. Crop it to just you and try again.";
  if (seen.age !== "adult" || seen.undress !== "none") throw new Error("Unclear answer");
  return null;
}

const CLOTHES_PROMPT = `You check photos for a wardrobe app. Someone adds a photo of clothing, footwear or an accessory they own or want, such as sunglasses, a watch, a bag, a belt or jewellery. It may lie on a bed, hang somewhere, come from a shop, or be worn by a model.
clothing: true if clothing, footwear or an accessory someone wears or carries is the main thing in the photo.
intimate: true if that piece is underwear, lingerie or swimwear. Sports bras, shorts, tights and nightwear are not.
child: true if a person who looks under 18 is in the photo. Children's clothes with nobody in them are false.
nude: true if the photo shows exposed genitals, buttocks or female nipples, or sexual content.`;

const flag = { type: "boolean" };
const CLOTHES_SCHEMA = {
  type: "object",
  properties: { clothing: flag, intimate: flag, child: flag, nude: flag },
  required: ["clothing", "intimate", "child", "nude"],
};

export async function screenClothes(photo: Buffer): Promise<Verdict> {
  const seen = (await askJson("Checking photos", CLOTHES_PROMPT, [photo], CLOTHES_SCHEMA)) as Record<string, unknown>;
  if (seen.child === true) return "There's a child in this photo. Use one of just the piece.";
  if (seen.nude === true) return "We can't use photos with nudity.";
  if (seen.clothing === false) return "We can't see anything to wear in this photo. Try one with the whole piece in it.";
  if (seen.intimate === true) return "Flamingle doesn't do underwear or swimwear. Everything else is welcome.";
  if (seen.clothing !== true || seen.child !== false || seen.nude !== false) throw new Error("Unclear answer");
  return null;
}

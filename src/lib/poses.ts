import { anyOf } from "./any-of.ts";

/**
 * How someone stands in a try-on, so a page of looks isn't one stance over and over. They're the stances of a fashion
 * page, with most of the face and nearly all of the clothes in view. Which one comes next is left to chance.
 */
export const POSES = [
  { id: "folded", name: "Arms folded", how: "arms folded loosely across the ribs, the weight on one leg with the other knee bent and its foot set forward, the head turned to one side and tipped slightly down. The collar, shoulders and hem of the top stay in view" },
  { id: "walking", name: "Walking", how: "walking towards the camera in mid-step, arms swinging loosely, with an easy smile" },
  { id: "ankles", name: "Ankles crossed", how: "legs crossed at the ankle with the hips tilted, one arm hanging loose and the other behind the back, looking calmly past the camera" },
  { id: "pocket", name: "Hand in pocket", how: "standing at ease with the weight on one leg, one hand in a pocket, or resting at the side if the clothes have none" },
  { id: "cuff", name: "Fixing a cuff", how: "the fingers of one hand resting on the bare wrist or sleeve of the other at waist height, wearing nothing there that wasn't there before, feet apart, the head tipped down and turned a little to one side" },
  { id: "hip", name: "Hand on hip", how: "one hand resting on the hip, the other arm loose, one foot slightly ahead" },
  { id: "stride", name: "Mid-step", how: "caught in mid-step with the body in a three-quarter turn, shoulders loose, arms held a little away from the body, looking off to one side with a calm, confident face" },
  { id: "clasped", name: "Hands clasped", how: "hands loosely clasped low in front, the body in a three-quarter turn, the weight on the back leg with the front knee bent inwards, the head turned to look off to one side" },
  { id: "photo", name: "As in your photo", how: null },
] as const;
export type PoseId = (typeof POSES)[number]["id"];

const NEVER = Number.MAX_SAFE_INTEGER;

/** How many looks ago they stood like this, going by poses from newest to oldest. */
const since = (id: string, recent: (string | null)[]) => {
  const at = recent.indexOf(id);
  return at < 0 ? NEVER : at;
};

/** None of the last few comes up again, which still leaves some to choose from. */
const RESTING = 5;
/** Any pose they haven't had in their latest looks, going from newest to oldest. */
export function nextPose(recent: (string | null)[], random = Math.random): PoseId {
  return anyOf(POSES.filter((pose) => pose.how && !recent.slice(0, RESTING).includes(pose.id)), random).id;
}

/** Looks this close together never stand alike, if it can be helped. There are eight poses besides the one in the photo. */
const APART = 7;
/** An extra AI picture of a look has this many figures in it. */
const PER_SHEET = 4;

/** The same shuffle for the same words, so that the page and the picture made for it agree. */
const shuffled = (words: string) => [...words].reduce((sum, letter) => Math.imul(sum ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** The poses to draw a look in next: those out of sight the longest, in any order, leaving out the ones it has. */
export function posesToDraw(lookId: string, has: string[], recent: string[]) {
  return POSES.filter((pose) => pose.how && !has.includes(pose.id))
    .sort((a, b) => since(b.id, recent) - since(a.id, recent) || shuffled(lookId + a.id) - shuffled(lookId + b.id))
    .slice(0, PER_SHEET)
    .map((pose) => pose.id);
}

type Standing = { pose: string };
type Posed<S extends Standing> = { id: string; stances: S[]; canPose: boolean };

/**
 * Chooses how each look on a page stands, newest first, so that no pose comes round again for as long as possible.
 * `draw` has the looks that would still repeat one, and the poses that would put that right.
 */
export function spreadPoses<S extends Standing>(looks: Posed<S>[]) {
  const shown = new Map<string, S>();
  const draw: { lookId: string; poses: PoseId[] }[] = [];
  const recent: string[] = [];
  for (const { id, stances, canPose } of looks) {
    if (!stances.length) continue;
    // The first look fills the screen, so it keeps its own picture, which is the sharpest.
    const best = recent.length ? stances.reduce((a, b) => (since(b.pose, recent) > since(a.pose, recent) ? b : a)) : stances[0];
    shown.set(id, best);
    let pose = best.pose;
    if (canPose && since(pose, recent) < APART) {
      const poses = posesToDraw(id, stances.map((s) => s.pose), recent);
      draw.push({ lookId: id, poses });
      pose = poses[0]; // What it will show, so the looks after it don't plan the same.
    }
    recent.unshift(pose);
  }
  return { shown, draw };
}

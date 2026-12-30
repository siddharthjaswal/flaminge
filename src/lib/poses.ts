/**
 * How someone stands in a try-on, so a page of looks isn't one stance over and over. They're the stances of a fashion
 * page, with most of the face and nearly all of the clothes in view. The order is the order they come round in, so
 * no two alike are next to each other.
 */
export const POSES = [
  { id: "folded", how: "arms folded loosely across the ribs, the weight on one leg with the other knee bent and its foot set forward, the head turned to one side and tipped slightly down. The collar, shoulders and hem of the top stay in view" },
  { id: "walking", how: "walking towards the camera in mid-step, arms swinging loosely, with an easy smile" },
  { id: "ankles", how: "legs crossed at the ankle with the hips tilted, one arm hanging loose and the other behind the back, looking calmly past the camera" },
  { id: "pocket", how: "standing at ease with the weight on one leg, one hand in a pocket, or resting at the side if the clothes have none" },
  { id: "cuff", how: "one hand adjusting the other wrist at waist height, as if fastening a watch, feet apart, the head tipped down and turned a little to one side" },
  { id: "hip", how: "one hand resting on the hip, the other arm loose, one foot slightly ahead" },
  { id: "stride", how: "caught in mid-step with the body in a three-quarter turn, shoulders loose, arms held a little away from the body, looking off to one side with a calm, confident face" },
  { id: "clasped", how: "hands loosely clasped low in front, the body in a three-quarter turn, the weight on the back leg with the front knee bent inwards, the head turned to look off to one side" },
  { id: "photo", how: null },
] as const;
export type PoseId = (typeof POSES)[number]["id"];

/** The one they've gone longest without, going by their looks from newest to oldest. */
export function nextPose(recent: (string | null)[]): PoseId {
  const since = (id: string) => {
    const at = recent.indexOf(id);
    return at < 0 ? Infinity : at;
  };
  return POSES.reduce((best, pose) => (since(pose.id) > since(best.id) ? pose : best)).id;
}

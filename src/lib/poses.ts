/**
 * How someone stands in a try-on, so a page of looks isn't one stance over and over. Each is a small thing people do
 * in photos, faces the camera and leaves the clothes in plain view. The order is the order they come round in.
 */
export const POSES = [
  { id: "pocket", how: "standing at ease with the weight on one leg, one hand in a pocket, or resting at the side if the clothes have none" },
  { id: "walking", how: "walking towards the camera in mid-step, arms swinging loosely, with an easy smile" },
  { id: "turned", how: "the body turned about thirty degrees to one side, the face to the camera, arms relaxed" },
  { id: "hip", how: "one hand resting on the hip, the other arm loose, one foot slightly ahead" },
  { id: "aside", how: "standing relaxed and glancing off to one side with a slight smile, one hand lightly touching the other wrist" },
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

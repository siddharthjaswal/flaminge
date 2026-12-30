import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPose, POSES, spreadPoses } from "./poses.ts";

test("goes round all the poses before repeating one", () => {
  const looks: string[] = [];
  for (let i = 0; i < POSES.length * 2; i++) looks.unshift(nextPose(looks));
  assert.equal(new Set(looks.slice(0, POSES.length)).size, POSES.length);
  for (let i = 1; i < looks.length; i++) assert.notEqual(looks[i], looks[i - 1]);
});

test("starts with something new for someone whose looks are all as in their photo", () => {
  assert.notEqual(nextPose(["photo", "photo", "photo"]), "photo");
  assert.equal(nextPose([]), POSES[0].id);
  assert.equal(nextPose(["a pose we dropped", null]), POSES[0].id);
});

const look = (id: number, poses: string[], canPose = false) => ({ id: `${id}`, stances: poses.map((pose) => ({ pose })), canPose });

test("shows a pose each look has that the ones around it don't", () => {
  const { shown, draw } = spreadPoses([look(1, ["photo", "hip"]), look(2, ["photo", "walking", "hip"]), look(3, ["photo", "walking", "hip"])]);
  assert.deepEqual([...shown.values()].map((s) => s.pose), ["photo", "walking", "hip"]);
  assert.deepEqual(draw, []);
});

test("asks for new poses only where looks would stand alike, and then none do", () => {
  const looks = Array.from({ length: 20 }, (_, i) => look(i, ["photo"], true));
  const { shown, draw } = spreadPoses(looks);
  assert.ok(!draw.some((d) => d.lookId === "0"), "The first look had nothing to repeat");
  assert.equal(shown.size, 20);
  for (const { poses } of draw) assert.equal(new Set(poses).size, 4);
  const after = looks.map((l) => look(Number(l.id), ["photo", ...(draw.find((d) => d.lookId === l.id)?.poses ?? [])], !draw.some((d) => d.lookId === l.id)));
  const second = spreadPoses(after);
  assert.deepEqual(second.draw, [], "It would go on making pictures");
  const row = [...second.shown.values()].map((s) => s.pose);
  row.forEach((pose, i) => assert.ok(!row.slice(Math.max(0, i - 7), i).includes(pose), `${pose} came back too soon: ${row}`));
});

test("lives with a repeat when a look can't have more poses", () => {
  const { shown, draw } = spreadPoses([look(1, ["hip"]), look(2, ["hip"]), look(3, [])]);
  assert.equal(shown.get("2")!.pose, "hip");
  assert.equal(shown.has("3"), false);
  assert.deepEqual(draw, []);
});

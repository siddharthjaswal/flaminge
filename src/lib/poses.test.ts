import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPose, POSES, posesToDraw, spreadPoses } from "./poses.ts";

test("mixes the poses up, and rests each one for a while", () => {
  const looks: string[] = [];
  for (let i = 0; i < 400; i++) looks.unshift(nextPose(looks));
  looks.forEach((pose, i) => assert.ok(!looks.slice(i + 1, i + 6).includes(pose), "A pose came straight back"));
  const posed = POSES.filter((pose) => pose.how).map((pose) => pose.id);
  assert.deepEqual([...new Set(looks)].sort(), [...posed].sort());
  // By chance, not in a round that anyone could learn.
  assert.ok(new Set(looks.slice(0, 390).map((pose, i) => pose + looks[i + 1])).size > posed.length * 2);
  assert.ok(posed.includes(nextPose(["photo", null, "a pose we dropped"], () => 0.999)));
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

test("draws different poses for different looks, but always the same for one", () => {
  const sets = Array.from({ length: 12 }, (_, i) => posesToDraw(`look ${i}`, ["photo"], []).join());
  assert.ok(new Set(sets).size > 6);
  assert.equal(posesToDraw("look 3", ["photo"], []).join(), sets[3]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPose, POSES } from "./poses.ts";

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

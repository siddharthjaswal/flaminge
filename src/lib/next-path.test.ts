import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPath } from "./next-path.ts";

test("keeps paths inside the app, including a shared link", () => {
  assert.equal(nextPath("/add?url=https%3A%2F%2Fshop.com%2Fp"), "/add?url=https%3A%2F%2Fshop.com%2Fp");
});

test("never leaves the app", () => {
  for (const value of [
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "javascript:alert(1)",
    "",
    undefined,
  ]) {
    assert.equal(nextPath(value), "/", String(value));
  }
});

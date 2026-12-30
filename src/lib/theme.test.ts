import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { GROUND, LOOKS } from "./theme.ts";

const css = readFileSync(new URL("../app/themes.css", import.meta.url), "utf8");

/** The values one look gives its names, by day or by night. */
function tokens(look: string, mode: "light" | "dark") {
  // The closets share a block, and then each has its own.
  const shared = look.startsWith("closet") ? /\[data-look\^="closet"\] \{([^}]*)\}/.exec(css)![1] : "";
  const block = shared + new RegExp(`\\[data-look="${look}"\\] \\{([^}]*)\\}`).exec(css)![1];
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+): ([^;]+);/g)].map(([, name, value]) => {
      const pair = /light-dark\((#\w+), (#\w+)\)/.exec(value);
      return [name, pair ? pair[mode === "light" ? 1 : 2] : value];
    }),
  );
}

function brightness(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

for (const { id, hasNight } of LOOKS) {
  for (const mode of hasNight ? (["light", "dark"] as const) : (["light"] as const)) {
    test(`${id} is readable${hasNight ? ` by ${mode === "light" ? "day" : "night"}` : ""}`, () => {
      const t = tokens(id, mode);
      for (const [text, behind] of [
        ["ink", "ground"],
        ["ink", "panel"],
        ["title", "ground"],
        ["title", "panel"],
        ["alert", "ground"],
        ["alert", "panel"],
        ["on-accent", "accent"],
        ["on-pick", "pick"],
      ]) {
        const found = contrast(t[text], t[behind]);
        assert.ok(found >= 4.5, `${text} on ${behind} is only ${found.toFixed(1)}`);
      }
      assert.equal(GROUND[id][mode], t.ground, "The status bar doesn't match the page");
    });
  }
}

test("every look sets the same names, so none is left with another look's colours", () => {
  const vice = Object.keys(tokens("vice", "light")).filter((name) => !/^(room|wear)/.test(name));
  for (const { id } of LOOKS) {
    const own = tokens(id, "light");
    assert.deepEqual(vice.filter((name) => !(name in own)), [], `${id} is missing some`);
  }
});

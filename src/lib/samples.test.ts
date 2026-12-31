import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { PEOPLE, picture, SAMPLE_CLOTHES } from "./samples.ts";

test("everyone has a picture in everything they can be dressed in", () => {
  const there = (url: string) => assert.ok(existsSync(new URL(`../../public${url}`, import.meta.url)), url);
  for (const { id, wears } of PEOPLE) {
    const of = (category: string) => SAMPLE_CLOTHES[wears].filter((g) => g.category === category);
    for (const top of of("top")) for (const bottom of of("bottom")) there(picture(id, top.id, bottom.id));
    for (const other of ["best", "plain", "face"]) there(picture(id, other));
    for (const garment of SAMPLE_CLOTHES[wears]) there(garment.imageUrl);
  }
});

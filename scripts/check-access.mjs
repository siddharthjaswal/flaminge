// Proves that people can't read or change each other's data. Needs `pnpm db:start`.
// Run: node --env-file=.env.local scripts/check-access.mjs
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_SECRET_KEY: secret } = process.env;
assert.match(url, /127\.0\.0\.1|localhost/, "Only run this against the local database");
const options = { auth: { persistSession: false } };
const admin = createClient(url, secret, options);

async function person() {
  const client = createClient(url, key, options);
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  return { client, id: data.user.id };
}

const [a, b] = await Promise.all([person(), person()]);
try {
  const files = (p) => p.client.storage.from("wardrobe");
  const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" });
  const path = `${a.id}/garments/test.jpg`;

  assert.equal((await files(a).upload(path, jpeg)).error, null);
  assert.equal((await files(a).download(path)).error, null);
  assert.ok((await files(b).download(path)).error, "B can download A's file");
  assert.ok((await files(b).createSignedUrl(path, 60)).error, "B can sign A's file");
  assert.ok((await files(b).upload(`${a.id}/garments/evil.jpg`, jpeg)).error, "B can write to A's folder");
  assert.ok((await files(a).upload(`${a.id}/renders/fake.jpg`, jpeg)).error, "A can forge a render file");
  assert.ok(!(await fetch(`${url}/storage/v1/object/public/wardrobe/${path}`)).ok, "Files are public");

  const garment = { name: "Tee", category: "top", image_path: path };
  assert.equal((await a.client.from("garments").insert(garment)).error, null);
  assert.deepEqual((await b.client.from("garments").select()).data, [], "B can read A's garments");
  assert.ok((await b.client.from("garments").insert(garment)).error, "B can point a garment at A's file");
  assert.ok((await b.client.from("garments").insert({ ...garment, user_id: a.id })).error, "B can add to A's closet");

  const render = { user_id: a.id, cache_key: "x", provider: "sample" };
  assert.ok((await a.client.from("renders").insert(render)).error, "People can create renders directly");
  assert.equal((await admin.from("renders").insert(render)).error, null);
  assert.equal((await a.client.from("renders").select()).data.length, 1);
  assert.deepEqual((await b.client.from("renders").select()).data, [], "B can read A's renders");
  assert.ok(
    (await a.client.from("renders").delete().eq("user_id", a.id)).error,
    "People can delete renders to reset their limit",
  );
  const anon = createClient(url, key, options);
  assert.ok((await anon.from("garments").select()).error, "Signed-out visitors can query garments");
  console.log("Access rules hold.");
} finally {
  await admin.storage.from("wardrobe").remove([`${a.id}/garments/test.jpg`]);
  await Promise.all([a, b].map((p) => admin.auth.admin.deleteUser(p.id)));
}

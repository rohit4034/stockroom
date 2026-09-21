import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const hosted =
  process.argv.includes("--hosted-project") &&
  process.argv[process.argv.indexOf("--hosted-project") + 1] ===
    "qwiladsujzxxswbkceqj" &&
  url === "https://qwiladsujzxxswbkceqj.supabase.co";
if ((!url || new URL(url).port !== "55321") && !hosted)
  throw new Error(
    "Tests require local Stockroom or the explicit approved hosted project.",
  );
const make = () =>
  createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const a = make(),
  b = make(),
  anon = make();
const must = (r) => {
  if (r.error) throw r.error;
  return r.data;
};
const owner = must(
  await a.auth.signInWithPassword({
    email: "analyst@stockroom.demo",
    password: process.env.DEMO_PASSWORD,
  }),
).user;
const other = must(
  await b.auth.signInWithPassword({
    email: "reviewer@stockroom.demo",
    password: process.env.DEMO_PASSWORD,
  }),
).user;
const bucket = "vehicle-photos",
  path = `${owner.id}/${crypto.randomUUID()}.jpg`,
  bytes = await readFile("public/cars/bmw-3.jpg");
const results = [];
const pass = (test) => {
  results.push({ test, status: "passed" });
  console.log("PASS", test);
};
try {
  must(
    await a.storage
      .from(bucket)
      .upload(path, bytes, { contentType: "image/jpeg" }),
  );
  const blob = must(await a.storage.from(bucket).download(path));
  assert.deepEqual(Buffer.from(await blob.arrayBuffer()), bytes);
  pass(
    "Owner upload and persistent authenticated download preserve photo bytes",
  );
  assert((await b.storage.from(bucket).download(path)).error);
  assert((await anon.storage.from(bucket).download(path)).error);
  assert((await b.storage.from(bucket).createSignedUrl(path, 60)).error);
  pass("Other account and anonymous downloads/signing denied");
  assert(
    (
      await b.storage.from(bucket).upload(`${owner.id}/forbidden.jpg`, bytes, {
        contentType: "image/jpeg",
      })
    ).error,
  );
  await b.storage.from(bucket).remove([path]);
  must(await a.storage.from(bucket).download(path));
  pass("Other account cannot upload into owner folder or delete owner photo");
  assert(
    (
      await a.storage
        .from(bucket)
        .upload(`${owner.id}/invalid.svg`, Buffer.from("<svg/>"), {
          contentType: "image/svg+xml",
        })
    ).error,
  );
  assert(
    (
      await a.storage
        .from(bucket)
        .upload(`${owner.id}/oversized.jpg`, Buffer.alloc(6 * 1024 * 1024), {
          contentType: "image/jpeg",
        })
    ).error,
  );
  pass("Bucket enforces image MIME allowlist and 5 MB size limit");
  const vehicle = must(await a.from("vehicles").select("*").limit(1).single());
  assert(
    (
      await a
        .from("vehicles")
        .update({ image_path: `${other.id}/foreign.jpg` })
        .eq("id", vehicle.id)
    ).error,
  );
  pass("Vehicle cannot reference another owner photo path");
} finally {
  must(await a.storage.from(bucket).remove([path]));
  await a.auth.signOut();
  await b.auth.signOut();
}
await writeFile(
  hosted
    ? "evidence/hosted-photo-security-tests.json"
    : "evidence/photo-security-tests.json",
  JSON.stringify({ testedAt: new Date().toISOString(), results }, null, 2),
);

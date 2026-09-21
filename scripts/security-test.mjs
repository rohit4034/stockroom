import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const hosted =
  process.argv.includes("--hosted-project") &&
  process.argv[process.argv.indexOf("--hosted-project") + 1] ===
    "qwiladsujzxxswbkceqj" &&
  url === "https://qwiladsujzxxswbkceqj.supabase.co";
if ((!url || new URL(url).port !== "55321") && !hosted)
  throw new Error(
    "Tests require local Stockroom or the explicit approved hosted project.",
  );
const client = () =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const a = client(),
  b = client(),
  anon = client();
const must = (r) => {
  if (r.error) throw r.error;
  return r.data;
};
const results = [];
const pass = (test) => {
  results.push({ test, status: "passed" });
  console.log("PASS", test);
};
const user = must(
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
let vehicle, cost, sale;
const today = new Date().toISOString().slice(0, 10);
try {
  const foreign = must(await b.from("vehicles").select("*").limit(1))[0];
  assert.equal(
    must(await a.from("vehicle_financials").select("*").eq("id", foreign.id))
      .length,
    0,
  );
  for (const table of ["vehicles", "costs", "sales", "vehicle_financials"])
    assert((await anon.from(table).select("*")).error);
  assert((await anon.rpc("stockroom_analytics")).error);
  pass("Anonymous access denied; invoker view hides the other account");
  assert(
    (
      await a.from("costs").insert({
        owner_id: user.id,
        vehicle_id: foreign.id,
        category: "inspection",
        amount: 100,
        incurred_on: today,
        description: "must fail",
      })
    ).error,
  );
  assert(
    (
      await a.from("vehicles").insert({
        owner_id: other.id,
        stock_number: "ATTACK",
        make: "QA",
        model: "QA",
        model_year: 2024,
        mileage_km: 0,
        acquired_on: today,
        purchase_price: 100,
        asking_price: 200,
      })
    ).error,
  );
  pass("Cross-owner inserts and vehicle relationships rejected");
  vehicle = must(
    await a
      .from("vehicles")
      .insert({
        stock_number: `QA-${Date.now()}`,
        make: "QA",
        model: "Profit test",
        model_year: 2024,
        mileage_km: 0,
        acquired_on: today,
        purchase_price: 1000,
        asking_price: 1600,
      })
      .select()
      .single(),
  );
  cost = must(
    await a
      .from("costs")
      .insert({
        vehicle_id: vehicle.id,
        category: "inspection",
        amount: 125,
        incurred_on: today,
        description: "test inspection",
      })
      .select()
      .single(),
  );
  assert((await a.from("vehicles").delete().eq("id", vehicle.id)).error);
  assert(
    (
      await a
        .from("vehicles")
        .update({ owner_id: other.id })
        .eq("id", vehicle.id)
    ).error,
  );
  pass("Linked deletion and ownership reassignment prevented");
  let row = must(
    await a
      .from("vehicle_financials")
      .select("*")
      .eq("id", vehicle.id)
      .single(),
  );
  assert.equal(row.total_cost, 1125);
  assert.equal(row.gross_profit, null);
  assert.equal(row.status, "in_stock");
  sale = must(
    await a
      .from("sales")
      .insert({
        vehicle_id: vehicle.id,
        sold_on: today,
        sale_price: 1500,
        reference: "QA realized test",
      })
      .select()
      .single(),
  );
  row = must(
    await a
      .from("vehicle_financials")
      .select("*")
      .eq("id", vehicle.id)
      .single(),
  );
  assert.equal(row.gross_profit, 375);
  assert.equal(row.gross_margin, 25);
  assert.equal(row.status, "sold");
  pass("Profit = proceeds − acquisition − costs; unsold profit remains null");
  assert(
    (
      await a.from("sales").insert({
        vehicle_id: vehicle.id,
        sold_on: today,
        sale_price: 1600,
        reference: "duplicate",
      })
    ).error,
  );
  assert(
    (
      await a.from("costs").insert({
        vehicle_id: vehicle.id,
        category: "repairs",
        amount: 100,
        incurred_on: "2000-01-01",
        description: "invalid date",
      })
    ).error,
  );
  pass("Duplicate sale and pre-acquisition cost rejected");
  const updated = must(
    await a
      .from("costs")
      .update({ amount: 225 })
      .eq("id", cost.id)
      .eq("updated_at", cost.updated_at)
      .select()
      .single(),
  );
  const stale = must(
    await a
      .from("costs")
      .update({ amount: 300 })
      .eq("id", cost.id)
      .eq("updated_at", cost.updated_at)
      .select(),
  );
  assert.equal(stale.length, 0);
  cost = updated;
  row = must(
    await a
      .from("vehicle_financials")
      .select("*")
      .eq("id", vehicle.id)
      .single(),
  );
  assert.equal(row.gross_profit, 275);
  pass(
    "Late cost edits recalculate profit; stale write guard prevents overwrite",
  );
  const since = "2020-01-01";
  const report = must(await a.rpc("stockroom_analytics", { since }));
  const all = must(await a.from("vehicle_financials").select("*"));
  assert(all.every((r) => r.owner_id === user.id));
  assert.equal(
    report.realized.profit,
    all
      .filter((r) => r.sold_on >= since)
      .reduce((sum, r) => sum + Number(r.gross_profit), 0),
  );
  assert.equal(
    report.summary.capital,
    all
      .filter((r) => !r.sale_id)
      .reduce((sum, r) => sum + Number(r.total_cost), 0),
  );
  assert(report.attention.every((r) => r.owner_id === user.id));
  pass(
    "SQL report totals reconcile with owned ledger; action rows stay private",
  );
  must(await a.from("sales").delete().eq("id", sale.id));
  sale = null;
  row = must(
    await a
      .from("vehicle_financials")
      .select("*")
      .eq("id", vehicle.id)
      .single(),
  );
  assert.equal(row.status, "in_stock");
  assert.equal(row.gross_profit, null);
  pass("Removing a sale returns capital to unsold stock");
} finally {
  if (sale) must(await a.from("sales").delete().eq("id", sale.id));
  if (cost) must(await a.from("costs").delete().eq("id", cost.id));
  if (vehicle) must(await a.from("vehicles").delete().eq("id", vehicle.id));
  await a.auth.signOut();
  await b.auth.signOut();
}
await mkdir("evidence", { recursive: true });
await writeFile(
  hosted
    ? "evidence/hosted-security-tests.json"
    : "evidence/security-tests.json",
  JSON.stringify({ testedAt: new Date().toISOString(), results }, null, 2),
);

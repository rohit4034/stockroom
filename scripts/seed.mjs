import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const hostedRef = process.argv[process.argv.indexOf("--hosted-project") + 1];
const approvedHosted =
  process.argv.includes("--hosted-project") &&
  hostedRef === "qwiladsujzxxswbkceqj" &&
  url === `https://${hostedRef}.supabase.co`;
const local =
  url &&
  ["localhost", "127.0.0.1"].includes(new URL(url).hostname) &&
  new URL(url).port === "55321";
if (!local && !approvedHosted)
  throw new Error(
    "Seed requires local Stockroom or an explicit approved --hosted-project reference.",
  );
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const must = (r) => {
  if (r.error) throw r.error;
  return r.data;
};
const date = (days) =>
  new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
const cars = [
  ["BMW", "330i M Sport", 145000],
  ["Porsche", "Macan", 207000],
  ["Mercedes-Benz", "C 200", 154000],
  ["Audi", "Q5", 142000],
  ["BMW", "X3", 136000],
  ["Porsche", "Cayenne", 239000],
  ["Audi", "A5 Sportback", 153000],
  ["Mercedes-Benz", "GLC 200", 182000],
  ["BMW", "520i", 129000],
  ["Audi", "Q7", 174000],
  ["Mercedes-Benz", "E 300", 199000],
  ["BMW", "X5", 213000],
];
for (const [account, email] of [
  "analyst@stockroom.demo",
  "reviewer@stockroom.demo",
].entries()) {
  let user = must(await admin.auth.admin.listUsers()).users.find(
    (u) => u.email === email,
  );
  if (!user)
    user = must(
      await admin.auth.admin.createUser({
        email,
        password: process.env.DEMO_PASSWORD,
        email_confirm: true,
      }),
    ).user;
  if (
    must(
      await admin
        .from("vehicles")
        .select("id")
        .eq("owner_id", user.id)
        .limit(1),
    ).length
  ) {
    console.log(email + ": existing records preserved");
    continue;
  }
  for (let i = 0; i < (account === 0 ? 26 : 8); i++) {
    const [make, model, base] = cars[i % cars.length];
    const sold = i >= 8,
      daysHeld = sold
        ? 18 + ((i * 7) % 61)
        : [12, 24, 37, 48, 64, 79, 96, 118][i];
    const soldAgo = sold ? 3 + (i - 8) * 9 : 0;
    const purchase = base - (i % 4) * 3500;
    const age = daysHeld + soldAgo;
    const vehicle = must(
      await admin
        .from("vehicles")
        .insert({
          owner_id: user.id,
          stock_number: `SR-${account + 1}${String(i + 1).padStart(3, "0")}`,
          make,
          model,
          model_year: 2021 + (i % 4),
          mileage_km: 14000 + i * 1720,
          acquired_on: date(age),
          purchase_price: purchase,
          asking_price: purchase + 27000,
          notes:
            "Fictional demonstration transaction. Photo is a model reference.",
        })
        .select()
        .single(),
    );
    const costs = [
      ["inspection", 650],
      ["repairs", 900 + (i % 5) * 850],
      ["detailing", 450],
    ];
    for (const [category, amount] of costs)
      must(
        await admin.from("costs").insert({
          owner_id: user.id,
          vehicle_id: vehicle.id,
          category,
          amount,
          incurred_on: date(age - 2),
          description: `Demo ${category} invoice`,
        }),
      );
    if (sold)
      must(
        await admin.from("sales").insert({
          owner_id: user.id,
          vehicle_id: vehicle.id,
          sold_on: date(soldAgo),
          sale_price: purchase + (i % 7 === 0 ? -1500 : 12000 + (i % 5) * 3200),
          reference: `DEMO-SALE-${i + 1}`,
        }),
      );
  }
  console.log(email + ": seeded synthetic acquisitions, costs and sales");
}

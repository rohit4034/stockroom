import { neon } from "@neondatabase/serverless";
import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { readFileSync } from "node:fs";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const sql = neon(process.env.DATABASE_URL);
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "Stockroom-Demo-2026!";

// Apply schema (Neon HTTP driver: one statement per query).
const schema = readFileSync(new URL("../db/001_schema.sql", import.meta.url), "utf8");
const statements = [];
let buf = "", inDollar = false;
for (const line of schema.split("\n")) {
  if ((line.match(/\$\$/g) || []).length % 2 === 1) inDollar = !inDollar;
  buf += line + "\n";
  if (!inDollar && line.trimEnd().endsWith(";")) { statements.push(buf); buf = ""; }
}
if (buf.trim()) statements.push(buf);
for (const stmt of statements) {
  const clean = stmt.replace(/^--.*$/gm, "").trim();
  if (clean) await sql.query(clean);
}
console.log(`schema applied (${statements.length} statements)`);

async function hash(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await promisify(scrypt)(password, salt, 64);
  return `scrypt:${salt}:${key.toString("hex")}`;
}
const date = (days) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
const cars = [
  ["BMW","330i M Sport",145000],["Porsche","Macan",207000],["Mercedes-Benz","C 200",154000],
  ["Audi","Q5",142000],["BMW","X3",136000],["Porsche","Cayenne",239000],
  ["Audi","A5 Sportback",153000],["Mercedes-Benz","GLC 200",182000],["BMW","520i",129000],
  ["Audi","Q7",174000],["Mercedes-Benz","E 300",199000],["BMW","X5",213000],
];
for (const [account, email] of ["analyst@stockroom.demo","reviewer@stockroom.demo"].entries()) {
  let rows = await sql`select id from app_users where email=${email}`;
  if (!rows.length)
    rows = await sql`insert into app_users(email,password_hash) values(${email},${await hash(DEMO_PASSWORD)}) returning id`;
  const userId = rows[0].id;
  const existing = await sql`select count(*)::int as n from vehicles where owner_id=${userId}`;
  if (existing[0].n > 0) { console.log(`${email}: existing ${existing[0].n} vehicles preserved`); continue; }
  let costs = 0, sales = 0;
  const total = account === 0 ? 26 : 8;
  for (let i = 0; i < total; i++) {
    const [make, model, base] = cars[i % cars.length];
    const sold = i >= 8;
    const daysHeld = sold ? 18 + ((i * 7) % 61) : [12,24,37,48,64,79,96,118][i];
    const soldAgo = sold ? 3 + (i - 8) * 9 : 0;
    const purchase = base - (i % 4) * 3500;
    const age = daysHeld + soldAgo;
    const v = await sql`insert into vehicles(owner_id,stock_number,make,model,model_year,mileage_km,acquired_on,purchase_price,asking_price,notes)
      values(${userId},${`SR-${account + 1}${String(i + 1).padStart(3, "0")}`},${make},${model},${2021 + (i % 4)},${14000 + i * 1720},${date(age)},${purchase},${purchase + 27000},${"Fictional demonstration transaction. Photo is a model reference."}) returning id`;
    for (const [category, amount] of [["inspection",650],["repairs",900 + (i % 5) * 850],["detailing",450]]) {
      await sql`insert into costs(owner_id,vehicle_id,category,amount,incurred_on,description) values(${userId},${v[0].id},${category},${amount},${date(age - 2)},${`Demo ${category} invoice`})`;
      costs++;
    }
    if (sold) {
      await sql`insert into sales(owner_id,vehicle_id,sold_on,sale_price,reference) values(${userId},${v[0].id},${date(soldAgo)},${purchase + (i % 7 === 0 ? -1500 : 12000 + (i % 5) * 3200)},${`DEMO-SALE-${i + 1}`})`;
      sales++;
    }
  }
  console.log(`${email}: seeded ${total} vehicles, ${costs} costs, ${sales} sales`);
}
const counts = await sql`select (select count(*)::int from app_users) users,(select count(*)::int from vehicles) vehicles,(select count(*)::int from costs) costs,(select count(*)::int from sales) sales,(select count(*)::int from vehicle_photos) photos`;
console.log("counts", counts[0]);

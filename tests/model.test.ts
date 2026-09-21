import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRecord, errorMessage } from "../src/lib/model";
const form = (values: Record<string, string>) => {
  const data = new FormData();
  Object.entries(values).forEach(([k, v]) => data.set(k, v));
  return data;
};
test("acquisition validates money and strips derived profit fields", () => {
  const data = form({
    stock_number: "QA",
    make: "BMW",
    model: "330i",
    model_year: "2023",
    mileage_km: "12000",
    acquired_on: "2026-01-01",
    purchase_price: "1000.50",
    asking_price: "1500",
    gross_profit: "999999",
  });
  const parsed = parseRecord("vehicles", data);
  assert.equal(parsed.purchase_price, 1000.5);
  assert.ok(!("gross_profit" in parsed));
  data.set("purchase_price", "-1");
  assert.throws(() => parseRecord("vehicles", data));
});
test("sale and cost require positive amounts and valid dates", () => {
  const data = form({
    vehicle_id: "a",
    sale_price: "0",
    sold_on: "2026-01-01",
    reference: "QA",
  });
  assert.throws(() => parseRecord("sales", data));
  data.set("sale_price", "1000");
  data.set("sold_on", "2026-02-30");
  assert.throws(() => parseRecord("sales", data));
  data.set("sold_on", "2026-01-01");
  assert.equal(parseRecord("sales", data).sale_price, 1000);
});
test("linked records and duplicate sales produce actionable errors", () => {
  assert.match(errorMessage({ code: "23503" }), /costs and sale/);
  assert.match(errorMessage({ code: "23505" }), /already exists/);
});

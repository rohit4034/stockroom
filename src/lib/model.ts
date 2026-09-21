export type Entity = "vehicles" | "costs" | "sales";
export interface RecordBase {
  id: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}
export interface Vehicle extends RecordBase {
  image_path?: string | null;
  stock_number: string;
  make: string;
  model: string;
  model_year: number;
  mileage_km: number;
  acquired_on: string;
  purchase_price: number;
  asking_price: number;
  notes: string | null;
  preparation_cost: number;
  total_cost: number;
  status: "in_stock" | "sold";
  days_held: number;
  sale_id: string | null;
  sold_on: string | null;
  sale_price: number | null;
  gross_profit: number | null;
  gross_margin: number | null;
}
export interface Cost extends RecordBase {
  vehicle_id: string;
  category: string;
  amount: number;
  incurred_on: string;
  description: string;
}
export interface Sale extends RecordBase {
  vehicle_id: string;
  sold_on: string;
  sale_price: number;
  reference: string;
}
export type LedgerRecord = Vehicle | Cost | Sale;
export interface Report {
  summary: {
    capital: number;
    unsold: number;
    aging: number;
    preparation: number;
  };
  realized: {
    profit: number;
    revenue: number;
    sold: number;
    days: number | null;
    margin: number | null;
  };
  monthly: { month: string; profit: number; revenue: number; count: number }[];
  aging: { band: string; count: number; capital: number }[];
  makes: {
    make: string;
    count: number;
    profit: number;
    days: number;
    margin: number;
  }[];
  attention: Vehicle[];
}
export const money = (n: number | null, compact = false) =>
  n === null
    ? "—"
    : new Intl.NumberFormat("en-AE", {
        style: "currency",
        currency: "AED",
        maximumFractionDigits: compact ? 1 : 0,
        ...(compact ? { notation: "compact" as const } : {}),
      }).format(n);
export const preciseMoney = (n: number) =>
  new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
  }).format(n);
export const dateLabel = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date + "T12:00:00Z"));
export const categories = [
  "inspection",
  "repairs",
  "detailing",
  "transport",
  "registration",
  "other",
];
export function parseRecord(entity: Entity, form: FormData) {
  const text = (key: string) => String(form.get(key) || "").trim();
  const required = (key: string) => {
    const v = text(key);
    if (!v) throw new Error("Complete all required fields.");
    return v;
  };
  const number = (key: string, positive = false) => {
    const v = Number(required(key));
    if (!Number.isFinite(v) || v < 0 || (positive && v === 0))
      throw new Error("Enter valid amounts.");
    return v;
  };
  const day = (key: string) => {
    const v = required(key);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
      !Number.isFinite(Date.parse(v)) ||
      new Date(v).toISOString().slice(0, 10) !== v ||
      v > new Date().toISOString().slice(0, 10)
    )
      throw new Error("Enter a valid date today or earlier.");
    return v;
  };
  if (entity === "vehicles") {
    const year = number("model_year"),
      mileage = number("mileage_km");
    if (
      !Number.isInteger(year) ||
      year < 1950 ||
      year > 2100 ||
      !Number.isInteger(mileage)
    )
      throw new Error("Check the model year and mileage.");
    return {
      stock_number: required("stock_number"),
      make: required("make"),
      model: required("model"),
      model_year: year,
      mileage_km: mileage,
      acquired_on: day("acquired_on"),
      purchase_price: number("purchase_price"),
      asking_price: number("asking_price"),
      notes: text("notes") || null,
    };
  }
  if (entity === "costs") {
    if (!categories.includes(text("category")))
      throw new Error("Choose a cost category.");
    return {
      vehicle_id: required("vehicle_id"),
      category: text("category"),
      amount: number("amount", true),
      incurred_on: day("incurred_on"),
      description: required("description"),
    };
  }
  return {
    vehicle_id: required("vehicle_id"),
    sold_on: day("sold_on"),
    sale_price: number("sale_price", true),
    reference: required("reference"),
  };
}
export function errorMessage(error: { code?: string; message?: string }) {
  if (error.code === "23503")
    return "Remove this vehicle’s recorded costs and sale before deleting it.";
  if (error.code === "23505")
    return "This stock number or vehicle sale already exists.";
  if (error.code === "23514")
    return "Check the dates and amounts. Future dates are not allowed.";
  return error.message || "Unable to save. Please try again.";
}

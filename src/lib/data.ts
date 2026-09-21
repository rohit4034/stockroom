import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  errorMessage,
  type Entity,
  type LedgerRecord,
  type Vehicle,
  type Report,
  type Cost,
  type Sale,
} from "./model";
let client: SupabaseClient | null = null;
// Auth and PostgREST can briefly disagree on the current second after a login.
// Retry only rejected reads, never writes, and preserve normal auth failures.
async function databaseFetch(input: RequestInfo | URL, init?: RequestInit) {
  const url = String(input),
    read =
      !init?.method ||
      init.method === "GET" ||
      (init.method === "POST" && url.includes("/rpc/stockroom_analytics"));
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(input, init);
    if (!read || response.status !== 401 || attempt >= 2) return response;
    const body = await response.clone().text();
    if (!body.includes("JWT issued at future")) return response;
    await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
  }
}
export function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return (client ??= createClient(url, key, {
    auth: { storageKey: `stockroom-auth-${new URL(url).host}` },
    global: { fetch: databaseFetch },
  }));
}
export async function report(days: number) {
  const since = new Date(Date.now() - days * 86400000)
    .toISOString()
    .slice(0, 10);
  const r = await database()!.rpc("stockroom_analytics", { since });
  if (r.error) throw new Error(errorMessage(r.error));
  return r.data as Report;
}
export async function inventory(page: number, q: string, status: string) {
  let query = database()!
    .from("vehicle_financials")
    .select("*", { count: "exact" })
    .order("acquired_on", { ascending: false })
    .order("id")
    .range(page * 10, page * 10 + 9);
  const clean = q
    .replace(/[,()%\\]/g, " ")
    .trim()
    .slice(0, 80);
  if (clean)
    query = query.or(
      `make.ilike.%${clean}%,model.ilike.%${clean}%,stock_number.ilike.%${clean}%`,
    );
  if (status !== "all") query = query.eq("status", status);
  const r = await query;
  if (r.error) throw new Error(errorMessage(r.error));
  return { rows: r.data as Vehicle[], count: r.count || 0 };
}
export async function detail(id: string) {
  const results = await Promise.all([
    database()!.from("vehicle_financials").select("*").eq("id", id).single(),
    database()!
      .from("costs")
      .select("*")
      .eq("vehicle_id", id)
      .order("incurred_on", { ascending: false }),
    database()!.from("sales").select("*").eq("vehicle_id", id).maybeSingle(),
  ]);
  for (const r of results) if (r.error) throw new Error(errorMessage(r.error));
  return {
    vehicle: results[0].data as Vehicle,
    costs: results[1].data as Cost[],
    sale: results[2].data as Sale | null,
  };
}
export async function save(
  entity: Entity,
  payload: Record<string, unknown>,
  existing?: LedgerRecord,
) {
  const c = database()!;
  const request = existing
    ? c
        .from(entity)
        .update(payload)
        .eq("id", existing.id)
        .eq("updated_at", existing.updated_at)
    : c.from(entity).insert(payload);
  const r = await request.select().maybeSingle();
  if (r.error) throw new Error(errorMessage(r.error));
  if (!r.data)
    throw new Error(
      "This record changed elsewhere. Close the form and refresh before editing.",
    );
  return r.data;
}
export async function remove(entity: Entity, record: LedgerRecord) {
  const r = await database()!
    .from(entity)
    .delete()
    .eq("id", record.id)
    .eq("updated_at", record.updated_at)
    .select("id");
  if (r.error) throw new Error(errorMessage(r.error));
  if (!r.data?.length)
    throw new Error("Record changed elsewhere. Refresh and try again.");
  if (entity === "vehicles" && (record as Vehicle).image_path) {
    await database()!
      .storage.from("vehicle-photos")
      .remove([(record as Vehicle).image_path!]);
  }
}

export const PHOTO_BUCKET = "vehicle-photos";
export async function saveVehicleWithPhoto(
  payload: Record<string, unknown>,
  existing: Vehicle | undefined,
  photo: File | undefined,
  removePhoto: boolean,
) {
  const client = database()!;
  let uploaded: string | undefined;
  const previous = existing?.image_path;
  if (photo) {
    const extensions: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    if (!extensions[photo.type] || photo.size > 5 * 1024 * 1024)
      throw new Error("Choose a JPG, PNG or WebP image up to 5 MB.");
    const { data, error } = await client.auth.getUser();
    if (error || !data.user)
      throw new Error("Sign in again before uploading a photo.");
    uploaded = `${data.user.id}/${crypto.randomUUID()}.${extensions[photo.type]}`;
    const result = await client.storage
      .from(PHOTO_BUCKET)
      .upload(uploaded, photo, { contentType: photo.type, upsert: false });
    if (result.error)
      throw new Error(
        "Photo upload failed. Your vehicle has not been saved. Please try again.",
      );
  }
  let saved;
  try {
    saved = await save(
      "vehicles",
      {
        ...payload,
        image_path: uploaded || (removePhoto ? null : previous || null),
      },
      existing,
    );
  } catch (error) {
    if (uploaded) await client.storage.from(PHOTO_BUCKET).remove([uploaded]);
    throw error;
  }
  if (previous && (uploaded || removePhoto)) {
    const cleanup = await client.storage.from(PHOTO_BUCKET).remove([previous]);
    if (cleanup.error)
      console.warn("Vehicle saved; previous photo cleanup will need retry.");
  }
  return saved;
}

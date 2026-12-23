import type { Entity, LedgerRecord, Vehicle, Report, Cost, Sale } from "./model";

export interface SessionUser { id: string; email: string }

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: init?.body instanceof FormData ? init.headers : { "content-type": "application/json", ...init?.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed. Please try again.");
  return data as T;
}

export async function me() {
  const { user } = await api<{ user: SessionUser | null }>("/api/auth/me");
  return user;
}
export async function signIn(email: string, password: string) {
  const { user } = await api<{ user: SessionUser }>("/api/auth/login", {
    method: "POST", body: JSON.stringify({ email, password }),
  });
  return user;
}
export async function signUp(email: string, password: string) {
  const { user } = await api<{ user: SessionUser }>("/api/auth/signup", {
    method: "POST", body: JSON.stringify({ email, password }),
  });
  return user;
}
export async function signOut() {
  await api("/api/auth/logout", { method: "POST", body: "{}" });
}
export async function report(days: number) {
  return api<Report>(`/api/report?days=${days}`);
}
export async function inventory(page: number, q: string, status: string) {
  const params = new URLSearchParams({ page: String(page), q, status });
  return api<{ rows: Vehicle[]; count: number }>(`/api/inventory?${params}`);
}
export async function detail(id: string) {
  return api<{ vehicle: Vehicle; costs: Cost[]; sale: Sale | null }>(`/api/vehicles/${id}`);
}
export async function save(entity: Entity, payload: Record<string, unknown>, existing?: LedgerRecord) {
  return api("/api/records", {
    method: "POST",
    body: JSON.stringify({ entity, payload, existing: existing && { id: existing.id, updated_at: existing.updated_at } }),
  });
}
export async function remove(entity: Entity, record: LedgerRecord) {
  await api("/api/records", {
    method: "DELETE",
    body: JSON.stringify({ entity, record: { id: record.id, updated_at: record.updated_at } }),
  });
}
export async function saveVehicleWithPhoto(
  payload: Record<string, unknown>,
  existing: Vehicle | undefined,
  photo: File | undefined,
  removePhoto: boolean,
) {
  if (photo && (!["image/jpeg","image/png","image/webp"].includes(photo.type) || photo.size > 4 * 1024 * 1024))
    throw new Error("Choose a JPG, PNG or WebP image up to 4 MB.");
  const form = new FormData();
  form.set("payload", JSON.stringify(payload));
  if (existing)
    form.set("existing", JSON.stringify({ id: existing.id, updated_at: existing.updated_at, image_path: existing.image_path ?? null }));
  form.set("removePhoto", String(removePhoto));
  if (photo) form.set("photo", photo);
  try {
    return await api("/api/records", { method: "POST", body: form });
  } catch (error) {
    if (photo && error instanceof Error && /fetch|network/i.test(error.message))
      throw new Error("Photo upload failed. Your vehicle has not been saved. Please try again.");
    throw error;
  }
}

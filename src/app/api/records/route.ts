import { sql, currentUser, json, unauthorized, dbError } from "@/lib/server/db";

const FIELDS: Record<string, string[]> = {
  vehicles: ["stock_number","make","model","model_year","mileage_km","acquired_on","purchase_price","asking_price","notes"],
  costs: ["vehicle_id","category","amount","incurred_on","description"],
  sales: ["vehicle_id","sold_on","sale_price","reference"],
};
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO = 4 * 1024 * 1024;

function clean(entity: string, payload: Record<string, unknown>) {
  const fields = FIELDS[entity];
  if (!fields) throw new Error("Unknown record type.");
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if (!(f in payload)) throw new Error("Complete all required fields.");
    out[f] = payload[f];
  }
  return out;
}

async function saveRecord(userId: string, entity: string, payload: Record<string, unknown>, existing?: { id: string; updated_at: string }, imagePath?: string | null, touchImage = false) {
  const data = clean(entity, payload);
  const q = sql();
  if (entity === "vehicles") {
    if (existing) {
      const rows = touchImage
        ? await q`update vehicles set stock_number=${data.stock_number},make=${data.make},model=${data.model},model_year=${data.model_year},mileage_km=${data.mileage_km},acquired_on=${data.acquired_on},purchase_price=${data.purchase_price},asking_price=${data.asking_price},notes=${data.notes},image_path=${imagePath} where id=${existing.id} and owner_id=${userId} and date_trunc('milliseconds',updated_at)=${existing.updated_at}::timestamptz returning *`
        : await q`update vehicles set stock_number=${data.stock_number},make=${data.make},model=${data.model},model_year=${data.model_year},mileage_km=${data.mileage_km},acquired_on=${data.acquired_on},purchase_price=${data.purchase_price},asking_price=${data.asking_price},notes=${data.notes} where id=${existing.id} and owner_id=${userId} and date_trunc('milliseconds',updated_at)=${existing.updated_at}::timestamptz returning *`;
      return rows[0];
    }
    const rows = await q`insert into vehicles(owner_id,stock_number,make,model,model_year,mileage_km,acquired_on,purchase_price,asking_price,notes,image_path) values(${userId},${data.stock_number},${data.make},${data.model},${data.model_year},${data.mileage_km},${data.acquired_on},${data.purchase_price},${data.asking_price},${data.notes},${imagePath ?? null}) returning *`;
    return rows[0];
  }
  if (entity === "costs") {
    if (existing) {
      const rows = await q`update costs set vehicle_id=${data.vehicle_id},category=${data.category},amount=${data.amount},incurred_on=${data.incurred_on},description=${data.description} where id=${existing.id} and owner_id=${userId} and date_trunc('milliseconds',updated_at)=${existing.updated_at}::timestamptz returning *`;
      return rows[0];
    }
    const rows = await q`insert into costs(owner_id,vehicle_id,category,amount,incurred_on,description) values(${userId},${data.vehicle_id},${data.category},${data.amount},${data.incurred_on},${data.description}) returning *`;
    return rows[0];
  }
  if (existing) {
    const rows = await q`update sales set vehicle_id=${data.vehicle_id},sold_on=${data.sold_on},sale_price=${data.sale_price},reference=${data.reference} where id=${existing.id} and owner_id=${userId} and date_trunc('milliseconds',updated_at)=${existing.updated_at}::timestamptz returning *`;
    return rows[0];
  }
  const rows = await q`insert into sales(owner_id,vehicle_id,sold_on,sale_price,reference) values(${userId},${data.vehicle_id},${data.sold_on},${data.sale_price},${data.reference}) returning *`;
  return rows[0];
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  try {
    if ((request.headers.get("content-type") || "").includes("multipart/form-data")) {
      const form = await request.formData();
      const payload = JSON.parse(String(form.get("payload") || "{}"));
      const existingRaw = form.get("existing");
      const existing = existingRaw ? JSON.parse(String(existingRaw)) : undefined;
      const removePhoto = form.get("removePhoto") === "true";
      const photo = form.get("photo");
      let newPhotoId: string | undefined;
      if (photo instanceof File && photo.size > 0) {
        if (!PHOTO_TYPES.includes(photo.type) || photo.size > MAX_PHOTO)
          return json({ error: "Choose a JPG, PNG or WebP image up to 4 MB." }, 400);
        const b64 = Buffer.from(await photo.arrayBuffer()).toString("base64");
        const rows = await sql()`insert into vehicle_photos(owner_id,content_type,data) values(${user.id},${photo.type},decode(${b64},'base64')) returning id`;
        newPhotoId = (rows[0] as { id: string }).id;
      }
      const previous: string | null = existing?.image_path ?? null;
      const imagePath = newPhotoId ?? (removePhoto ? null : previous);
      try {
        const saved = await saveRecord(user.id, "vehicles", payload, existing, imagePath, true);
        if (!saved) throw new Error("This record changed elsewhere. Close the form and refresh before editing.");
        if (previous && previous !== imagePath && /^[0-9a-f-]{36}$/i.test(previous))
          await sql()`delete from vehicle_photos where id=${previous} and owner_id=${user.id}`.catch(() => {});
        return json(saved);
      } catch (error) {
        if (newPhotoId)
          await sql()`delete from vehicle_photos where id=${newPhotoId} and owner_id=${user.id}`.catch(() => {});
        throw error;
      }
    }
    const { entity, payload, existing } = await request.json();
    const saved = await saveRecord(user.id, entity, payload, existing);
    if (!saved)
      return json({ error: "This record changed elsewhere. Close the form and refresh before editing." }, 409);
    return json(saved);
  } catch (error) {
    return json({ error: dbError(error) }, 400);
  }
}

export async function DELETE(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  try {
    const { entity, record } = await request.json();
    if (!FIELDS[entity]) return json({ error: "Unknown record type." }, 400);
    const q = sql();
    const rows =
      entity === "vehicles"
        ? await q`delete from vehicles where id=${record.id} and owner_id=${user.id} and date_trunc('milliseconds',updated_at)=${record.updated_at}::timestamptz returning id,image_path`
        : entity === "costs"
          ? await q`delete from costs where id=${record.id} and owner_id=${user.id} and date_trunc('milliseconds',updated_at)=${record.updated_at}::timestamptz returning id`
          : await q`delete from sales where id=${record.id} and owner_id=${user.id} and date_trunc('milliseconds',updated_at)=${record.updated_at}::timestamptz returning id`;
    if (!rows.length)
      return json({ error: "Record changed elsewhere. Refresh and try again." }, 409);
    const imagePath = (rows[0] as { image_path?: string }).image_path;
    if (imagePath && /^[0-9a-f-]{36}$/i.test(imagePath))
      await q`delete from vehicle_photos where id=${imagePath} and owner_id=${user.id}`.catch(() => {});
    return json({ ok: true });
  } catch (error) {
    return json({ error: dbError(error) }, 400);
  }
}

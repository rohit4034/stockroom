import { sql, currentUser, json, unauthorized } from "@/lib/server/db";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser(request); if (!user) return unauthorized();
  const { id } = await params;
  const [vehicle, costs, sales] = await Promise.all([
    sql()`select * from vehicle_financials where id=${id} and owner_id=${user.id}`,
    sql()`select id,owner_id,vehicle_id,category,amount::float8 as amount,incurred_on::text as incurred_on,description,created_at,updated_at from costs where vehicle_id=${id} and owner_id=${user.id} order by incurred_on desc`,
    sql()`select id,owner_id,vehicle_id,sold_on::text as sold_on,sale_price::float8 as sale_price,reference,created_at,updated_at from sales where vehicle_id=${id} and owner_id=${user.id}`,
  ]);
  if (!vehicle.length) return json({ error: "Vehicle not found." }, 404);
  return json({ vehicle: vehicle[0], costs, sale: sales[0] ?? null });
}

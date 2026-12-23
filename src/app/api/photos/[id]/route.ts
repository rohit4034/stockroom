import { sql, currentUser } from "@/lib/server/db";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser(request);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const rows = await sql()`select content_type, encode(data,'base64') as b64 from vehicle_photos where id=${id} and owner_id=${user.id}`;
  if (!rows.length) return new Response("Not found", { status: 404 });
  const row = rows[0] as { content_type: string; b64: string };
  return new Response(Buffer.from(row.b64, "base64"), { headers: { "content-type": row.content_type, "cache-control": "private, max-age=3600" } });
}

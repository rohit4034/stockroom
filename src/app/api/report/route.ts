import { sql, currentUser, json, unauthorized } from "@/lib/server/db";
export async function GET(request: Request) {
  const user = await currentUser(request); if (!user) return unauthorized();
  const days = Math.min(3650, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 180));
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const rows = await sql()`select stockroom_analytics(${user.id}::uuid, ${since}::date) as report`;
  return json((rows[0] as { report: unknown }).report);
}

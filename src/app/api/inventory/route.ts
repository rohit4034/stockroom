import { sql, currentUser, json, unauthorized } from "@/lib/server/db";
export async function GET(request: Request) {
  const user = await currentUser(request); if (!user) return unauthorized();
  const p = new URL(request.url).searchParams;
  const page = Math.max(0, Number(p.get("page")) || 0);
  const q = (p.get("q") || "").trim().slice(0, 80);
  const status = p.get("status") || "all";
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await sql()`
    select *, count(*) over()::int as _count from vehicle_financials
    where owner_id=${user.id}
      and (${q}='' or make ilike ${like} or model ilike ${like} or stock_number ilike ${like})
      and (${status}='all' or status=${status})
    order by acquired_on desc, id limit 10 offset ${page * 10}`;
  const count = rows.length ? (rows[0] as { _count: number })._count : 0;
  return json({ rows: rows.map((row) => { const { _count, ...r } = row as Record<string, unknown>; void _count; return r; }), count });
}

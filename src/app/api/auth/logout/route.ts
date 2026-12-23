import { sql, parseSessionCookie, tokenHash, clearCookie, json } from "@/lib/server/db";
export async function POST(request: Request) {
  const token = parseSessionCookie(request.headers.get("cookie"));
  if (token) await sql()`delete from app_sessions where token_hash=${tokenHash(token)}`;
  return json({ ok: true }, 200, { "set-cookie": clearCookie(request) });
}

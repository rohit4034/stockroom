import { sql, verifyPassword, createSession, sessionCookie, json } from "@/lib/server/db";
export async function POST(request: Request) {
  const { email, password } = await request.json().catch(() => ({}));
  if (!email || !password) return json({ error: "Check your email and password." }, 400);
  const rows = await sql()`select id,email,password_hash from app_users where email=${String(email).trim().toLowerCase()}`;
  const user = rows[0] as { id: string; email: string; password_hash: string } | undefined;
  if (!user || !(await verifyPassword(String(password), user.password_hash)))
    return json({ error: "Check your email and password." }, 401);
  const s = await createSession(user.id);
  return json({ user: { id: user.id, email: user.email } }, 200, { "set-cookie": sessionCookie(s.value, s.expires, request) });
}

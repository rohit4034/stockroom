import { sql, hashPassword, createSession, sessionCookie, json } from "@/lib/server/db";
export async function POST(request: Request) {
  const { email, password } = await request.json().catch(() => ({}));
  const clean = String(email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean) || String(password || "").length < 8)
    return json({ error: "Use a valid email and a password of at least 8 characters." }, 400);
  try {
    const rows = await sql()`insert into app_users(email,password_hash) values(${clean},${await hashPassword(String(password))}) returning id,email`;
    const user = rows[0] as { id: string; email: string };
    const s = await createSession(user.id);
    return json({ user }, 201, { "set-cookie": sessionCookie(s.value, s.expires, request) });
  } catch (e) {
    if ((e as {code?:string}).code === "23505") return json({ error: "An account with this email already exists. Sign in instead." }, 409);
    throw e;
  }
}

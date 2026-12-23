import { neon } from "@neondatabase/serverless";
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

export const sql = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured");
  return neon(url);
};

export const SESSION_COOKIE = "stockroom_session";
const secret = () => process.env.AUTH_SECRET || "stockroom-dev-secret-change-me";

export function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return promisify(scrypt)(password, salt, 64).then(
    (key) => `scrypt:${salt}:${(key as Buffer).toString("hex")}`,
  );
}
export async function verifyPassword(password: string, stored: string) {
  const [, salt, hex] = stored.split(":");
  if (!salt || !hex) return false;
  const key = (await promisify(scrypt)(password, salt, 64)) as Buffer;
  const expected = Buffer.from(hex, "hex");
  return key.length === expected.length && timingSafeEqual(key, expected);
}

const sign = (token: string) =>
  createHmac("sha256", secret()).update(token).digest("base64url");
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + 30 * 86400000);
  await sql()`insert into app_sessions(token_hash,user_id,expires_at) values(${tokenHash(token)},${userId},${expires.toISOString()})`;
  return { value: `${token}.${sign(token)}`, expires };
}

export function parseSessionCookie(header: string | null) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) {
      const value = decodeURIComponent(rest.join("="));
      const [token, signature] = value.split(".");
      if (!token || !signature) return null;
      const expected = sign(token);
      if (
        signature.length !== expected.length ||
        !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
      )
        return null;
      return token;
    }
  }
  return null;
}

export async function currentUser(request: Request) {
  const token = parseSessionCookie(request.headers.get("cookie"));
  if (!token) return null;
  const rows = await sql()`
    select u.id, u.email from app_sessions s
    join app_users u on u.id = s.user_id
    where s.token_hash = ${tokenHash(token)} and s.expires_at > now()`;
  return (rows[0] as { id: string; email: string } | undefined) ?? null;
}

export const json = (data: unknown, status = 200, headers?: HeadersInit) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

export const unauthorized = () => json({ error: "Sign in again." }, 401);

export function dbError(error: unknown) {
  const e = error as { code?: string; message?: string };
  if (e.code === "23503")
    return "Remove this vehicle’s recorded costs and sale before deleting it.";
  if (e.code === "23505")
    return "This stock number or vehicle sale already exists.";
  if (e.code === "23514")
    return "Check the dates and amounts. Future dates are not allowed.";
  if (/precede|Acquisition must|Vehicle is unavailable|Ownership/.test(e.message || ""))
    return e.message!;
  console.error(error);
  return "Unable to save. Please try again.";
}

const secure = (request?: Request) =>
  request && (request.url.startsWith("https://") || request.headers.get("x-forwarded-proto") === "https") ? "; Secure" : "";
export const sessionCookie = (value: string, expires: Date, request?: Request) =>
  `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Expires=${expires.toUTCString()}${secure(request)}`;
export const clearCookie = (request?: Request) =>
  `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(request)}`;

import { currentUser, json } from "@/lib/server/db";
export async function GET(request: Request) {
  const user = await currentUser(request);
  return json({ user });
}

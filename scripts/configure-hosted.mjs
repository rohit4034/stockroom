import { execFileSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  chmodSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
const ref = process.argv[2];
if (ref !== "qwiladsujzxxswbkceqj")
  throw new Error(
    "Pass the explicitly selected Stockroom hosted project reference.",
  );
const result = JSON.parse(
  execFileSync(
    "./node_modules/.bin/supabase",
    ["projects", "api-keys", "--project-ref", ref, "--output", "json"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  ),
);
const keys = Array.isArray(result) ? result : result.api_keys;
const anon = keys.find((k) => k.name === "anon")?.api_key;
const service = keys.find((k) => k.name === "service_role")?.api_key;
if (!anon || !service)
  throw new Error("Required project keys unavailable; no environment changed.");
const previous = existsSync(".env.hosted")
  ? readFileSync(".env.hosted", "utf8")
  : "";
const password =
  previous.match(/^DEMO_PASSWORD=(.+)$/m)?.[1] ||
  randomBytes(24).toString("base64url");
const publicConfig = `NEXT_PUBLIC_SUPABASE_URL=https://${ref}.supabase.co\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${anon}\n`;
writeFileSync(
  ".env.hosted",
  `${publicConfig}SUPABASE_SERVICE_ROLE_KEY=${service}\nDEMO_PASSWORD=${password}\n`,
  { mode: 0o600 },
);
chmodSync(".env.hosted", 0o600);
if (existsSync(".env.local") && !existsSync(".env.local-backup")) {
  copyFileSync(".env.local", ".env.local-backup");
  chmodSync(".env.local-backup", 0o600);
}
writeFileSync(".env.local", publicConfig, { mode: 0o600 });
chmodSync(".env.local", 0o600);
console.log(
  `Configured hosted project ${ref}. Local configuration backed up; credentials were not printed.`,
);

writeFileSync(
  ".env.hosted-login.txt",
  `Stockroom hosted demo login\nEmail: analyst@stockroom.demo\nPassword: ${password}\nSecond account: reviewer@stockroom.demo (same demo password)\n`,
  { mode: 0o600 },
);

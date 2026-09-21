import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
if (
  existsSync(".env.local") &&
  !/^NEXT_PUBLIC_SUPABASE_URL=http:\/\/(localhost|127\.0\.0\.1):55321$/m.test(
    readFileSync(".env.local", "utf8"),
  )
)
  throw new Error(
    "Stockroom is configured for hosted Supabase. Run npm run dev directly. To return to local, restore .env.local-backup first.",
  );
console.log("Starting the separate Stockroom database on port 55321…");
try {
  execFileSync(
    "./node_modules/.bin/supabase",
    [
      "start",
      "--exclude",
      "realtime,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
} catch (error) {
  console.error(
    String(
      error.stderr || "Supabase start failed. Check Docker is running.",
    ).slice(-2500),
  );
  process.exit(1);
}
execFileSync("./node_modules/.bin/supabase", ["migration", "up", "--local"], {
  stdio: ["ignore", "pipe", "pipe"],
});
if (!existsSync(".env.local")) {
  const info = JSON.parse(
    execFileSync("./node_modules/.bin/supabase", ["status", "-o", "json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }),
  );
  if (!info.API_URL || !info.ANON_KEY || !info.SERVICE_ROLE_KEY)
    throw new Error("Local credentials unavailable");
  writeFileSync(
    ".env.local",
    `NEXT_PUBLIC_SUPABASE_URL=${info.API_URL}\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${info.ANON_KEY}\nSUPABASE_SERVICE_ROLE_KEY=${info.SERVICE_ROLE_KEY}\nDEMO_PASSWORD=Stockroom-Demo-2026!\n`,
    { mode: 0o600 },
  );
}
execFileSync(process.execPath, ["--env-file=.env.local", "scripts/seed.mjs"], {
  stdio: "inherit",
});
console.log("Ready: npm run dev, then http://localhost:3300");

import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

await mkdir("evidence/raw-video", { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  recordVideo: {
    dir: "evidence/raw-video",
    size: { width: 1440, height: 1000 },
  },
});
const page = await context.newPage();
await page.goto("http://localhost:3300");
await page.getByRole("button", { name: "Fill demo credentials" }).click();
await page.getByRole("button", { name: "Open stockroom" }).click();
await page.getByRole("heading", { name: "What the stock earned." }).waitFor();
async function caption(text) {
  await page.evaluate((text) => {
    let el = document.getElementById("walkthrough-caption");
    if (!el) {
      el = document.createElement("div");
      el.id = "walkthrough-caption";
      el.style.cssText =
        "position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:9999;background:#14283ff2;color:white;padding:15px 24px;border:1px solid #7f99ba;border-radius:8px;font:16px Arial;max-width:90%;text-align:center;pointer-events:none;box-shadow:0 4px 25px #0003";
      document.body.append(el);
    }
    el.textContent = text;
  }, text);
}
console.log("Recording overview");
await caption(
  "Stockroom · real database, fictional demo transactions · synthesized narration",
);
await page.waitForTimeout(14000);
await caption(
  "Profit and stock aging are computed in PostgreSQL, under the signed-in account.",
);
await page.locator(".make-panel").scrollIntoViewIfNeeded();
await page.waitForTimeout(14000);
console.log("Recording inventory");
await page
  .getByRole("button", { name: "Inventory & ledger", exact: true })
  .click();
await page.getByLabel("Search inventory").fill("BMW");
await caption(
  "Search and filter inventory. Each acquisition connects to costs and a sale.",
);
await page.waitForTimeout(12000);
await page.locator(".stock-name").first().click();
await page.locator(".detail-hero").waitFor();
console.log("Recording vehicle ledger");
await caption(
  "The vehicle ledger reconciles purchase price, preparation costs and sale proceeds.",
);
await page.waitForTimeout(12000);
await page.locator(".detail-ledger").scrollIntoViewIfNeeded();
await caption(
  "Verified: CRUD, persistence, RLS isolation, exact profit, failure recovery and mobile accessibility.",
);
await page.waitForTimeout(14000);
const video = page.video();
await context.close();
const raw = await video.path();
await browser.close();
const encoder =
  process.env.FFMPEG_BIN ||
  (existsSync("node_modules/ffmpeg-static/ffmpeg")
    ? "node_modules/ffmpeg-static/ffmpeg"
    : "ffmpeg");
execFileSync(
  encoder,
  [
    "-y",
    "-i",
    raw,
    "-i",
    "evidence/walkthrough-audio.wav",
    "-vf",
    "tpad=stop_mode=clone:stop_duration=10",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "24",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-shortest",
    "-movflags",
    "+faststart",
    "evidence/stockroom-walkthrough.mp4",
  ],
  { stdio: "inherit" },
);
console.log("Saved evidence/stockroom-walkthrough.mp4");

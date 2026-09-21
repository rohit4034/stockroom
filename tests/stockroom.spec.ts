import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function fillCredentials(page: import("@playwright/test").Page) {
  if (process.env.DEMO_PASSWORD) {
    await page
      .getByLabel("Email", { exact: true })
      .fill("analyst@stockroom.demo");
    await page
      .getByLabel("Password", { exact: true })
      .fill(process.env.DEMO_PASSWORD);
  } else
    await page.getByRole("button", { name: "Fill demo credentials" }).click();
}
async function login(page: import("@playwright/test").Page) {
  await page.goto("/");
  await fillCredentials(page);
  await page.getByRole("button", { name: "Open stockroom" }).click();
  await expect(
    page.getByRole("heading", { name: "Good stock. Better decisions." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "What the stock earned." }),
  ).toBeVisible({ timeout: 20000 });
}
test("analytics, real photos, filters, responsive layout and accessibility", async ({
  page,
}) => {
  await login(page);
  await expect(page.locator(".profit-chart .recharts-bar")).toHaveCount(1);
  await expect(page.locator(".aging-doughnut .recharts-pie")).toHaveCount(1);
  await expect(page.locator(".make-profit-chart .recharts-bar")).toHaveCount(1);
  await page.getByLabel("Sales period").selectOption("90");
  await expect(page.locator(".report")).toHaveAttribute("aria-busy", "false");
  await expect
    .poll(() =>
      page
        .locator(".attention-photo img")
        .first()
        .evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
    )
    .toBe(true);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({ path: "evidence/desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({ path: "evidence/mobile.png", fullPage: true });
  await page
    .getByRole("button", { name: "Inventory & ledger", exact: true })
    .click();
  await page.getByLabel("Search inventory").fill("zzzzzzz");
  await expect(
    page.getByRole("heading", { name: "No vehicles found." }),
  ).toBeVisible();
});
test("vehicle, cost and sale CRUD persist and recalculate the ledger", async ({
  page,
}) => {
  await login(page);
  await page.getByRole("button", { name: "Add vehicle", exact: true }).click();
  const form = page.getByRole("dialog");
  const stock = `UI-${Date.now()}`;
  for (const [name, value] of Object.entries({
    "Stock number": stock,
    Make: "QA",
    Model: "Ledger coupe",
    "Model year": "2024",
    "Mileage (km)": "1500",
    "Acquisition date": "2026-01-01",
    "Purchase price (AED)": "1000",
    "Asking price (AED)": "1600",
  }))
    await form.getByLabel(name, { exact: true }).fill(value);
  await form.getByLabel("Vehicle photo").setInputFiles({
    name: "invalid.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("<svg/>"),
  });
  await expect(form.getByRole("alert")).toContainText("JPG, PNG or WebP");
  await form.getByLabel("Vehicle photo").setInputFiles("public/cars/bmw-3.jpg");
  await expect(
    form.getByAltText("Selected vehicle photo preview"),
  ).toBeVisible();
  await page.route("**/storage/v1/object/vehicle-photos/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await form.getByRole("button", { name: "Add vehicle", exact: true }).click();
  await expect(form.getByRole("alert")).toContainText("Photo upload failed");
  await page.unroute("**/storage/v1/object/vehicle-photos/**");
  await form.getByRole("button", { name: "Add vehicle", exact: true }).click();
  await expect(form).not.toBeVisible();
  await page
    .getByRole("button", { name: "Inventory & ledger", exact: true })
    .click();
  await page.getByLabel("Search inventory").fill(stock);
  await page.getByRole("button", { name: /QA Ledger coupe/ }).click();
  await page.getByRole("button", { name: "Edit vehicle", exact: true }).click();
  await form.getByLabel("Asking price (AED)").fill("1700");
  await form
    .getByLabel("Vehicle photo")
    .setInputFiles("public/cars/bmw-x3.jpg");
  await expect(
    form.getByAltText("Selected vehicle photo preview"),
  ).toBeVisible();
  await form.getByRole("button", { name: "Save changes" }).click();
  await expect(form).not.toBeVisible();
  await expect(page.locator(".sale-panel")).toContainText("1,700");
  await page.getByRole("button", { name: "Add cost", exact: true }).click();
  await form.getByLabel("Amount (AED)").fill("125");
  await form.getByLabel("Cost date").fill("2026-01-02");
  await form.getByLabel("Description / invoice").fill("Browser inspection");
  await form.getByRole("button", { name: "Add cost", exact: true }).click();
  await expect(form).not.toBeVisible();
  await expect(page.locator(".ledger-total")).toContainText("125");
  await page.getByRole("button", { name: "Record sale", exact: true }).click();
  await form.getByLabel("Sale date").fill("2026-01-05");
  await form.getByLabel("Sale proceeds (AED)").fill("1500");
  await form.getByLabel("Sale reference").fill("Browser sale");
  await form.getByRole("button", { name: "Add sale", exact: true }).click();
  await expect(form).not.toBeVisible();
  await expect(page.locator(".sale-panel")).toContainText("375");
  await page.reload();
  await page
    .getByRole("button", { name: "Inventory & ledger", exact: true })
    .click();
  await page.getByLabel("Search inventory").fill(stock);
  await page.getByRole("button", { name: /QA Ledger coupe/ }).click();
  const persistedPhoto = page.getByAltText(
    "QA Ledger coupe uploaded vehicle photo",
  );
  await expect(persistedPhoto).toBeVisible();
  await expect
    .poll(() =>
      persistedPhoto.evaluate(
        (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Edit vehicle", exact: true }).click();
  await form.getByRole("button", { name: "Remove photo", exact: true }).click();
  await form.getByRole("button", { name: "Save changes" }).click();
  await expect(form).not.toBeVisible();
  await expect(
    page.getByAltText("QA Ledger coupe uploaded vehicle photo"),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Edit cost Browser inspection" })
    .click();
  await form.getByLabel("Amount (AED)").fill("225");
  await form.getByRole("button", { name: "Save changes" }).click();
  await expect(form).not.toBeVisible();
  await expect(page.locator(".sale-panel")).toContainText("275");
  await page.getByRole("button", { name: "Edit sale", exact: true }).click();
  await form.getByLabel("Sale proceeds (AED)").fill("1600");
  await form.getByRole("button", { name: "Save changes" }).click();
  await expect(form).not.toBeVisible();
  await expect(page.locator(".sale-panel")).toContainText("375");
  await page
    .getByRole("button", { name: "Delete vehicle", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Remove record", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "recorded costs and sale",
  );
  await page.getByRole("button", { name: "Keep record" }).click();
  await page.getByRole("button", { name: "Remove sale", exact: true }).click();
  await page
    .getByRole("button", { name: "Remove record", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Record sale", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Delete cost Browser inspection" })
    .click();
  await page
    .getByRole("button", { name: "Remove record", exact: true })
    .click();
  await expect(
    page.getByText("Browser inspection", { exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Delete vehicle", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Remove record", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your inventory, accounted for." }),
  ).toBeVisible();
});
test("second account has a no-sales state and isolated inventory", async ({
  page,
}) => {
  await page.goto("/");
  await fillCredentials(page);
  await page
    .getByLabel("Email", { exact: true })
    .fill("reviewer@stockroom.demo");
  await page.getByRole("button", { name: "Open stockroom" }).click();
  await expect(
    page.getByText(
      "No sales in this period. Record a sale to see realized profit.",
    ),
  ).toBeVisible();
  await expect(page.locator(".metric-grid")).toContainText("0 completed sales");
  await page
    .getByRole("button", { name: "Inventory & ledger", exact: true })
    .click();
  await page.getByLabel("Search inventory").fill("SR-1001");
  await expect(
    page.getByRole("heading", { name: "No vehicles found." }),
  ).toBeVisible();
});
test("bad credentials and failed database requests show recovery", async ({
  page,
}) => {
  await page.goto("/");
  await fillCredentials(page);
  await page.getByLabel("Password", { exact: true }).fill("Wrong-password");
  await page.getByRole("button", { name: "Open stockroom" }).click();
  await expect(page.locator(".error")).toContainText(
    "Check your email and password",
  );
  await login(page);
  await page.route("**/rest/v1/**", (r) => r.abort());
  await page.getByRole("button", { name: "Refresh analytics" }).click();
  await expect(page.locator(".error")).toBeVisible();
  await page.unroute("**/rest/v1/**");
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.locator(".error")).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("heading", { name: "Open your stockroom." }),
  ).toBeVisible();
});

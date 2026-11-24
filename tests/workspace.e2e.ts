import { test, expect } from "@playwright/test";
// @ts-expect-error Shared JavaScript journey is intentionally framework-independent.
import { runProjectJourney } from "./ui-journey.mjs";
test("full project planning journey with versioned documents and verified tasks", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Nama", { exact: true }).fill("Browser fixture");
  await page.getByLabel("Email", { exact: true }).fill("browser@fixture.local");
  await page
    .getByLabel("Password", { exact: false })
    .fill("Fixture-only-password-2026");
  await page
    .getByRole("button", { name: "Buat workspace", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Rakit proyek baru", exact: true }),
  ).toBeVisible();
  const result = await runProjectJourney(page);
  expect(result.checks.length).toBe(7);
  // Login status is fixture-controlled: browser tests never consume subscription quota.
  await page.route("**/api/subscriptions", route => route.fulfill({ json: [
    { agent: "codex", ready: true, message: "Fixture subscription ready", loginCommand: "codex login" },
    { agent: "claude-code", ready: true, message: "Fixture subscription ready", loginCommand: "claude auth login" },
  ] }));
  await page.getByRole("button", { name: "Model & API", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pakai subscription ChatGPT / Claude" })).toBeVisible();
  await page.getByRole("button", { name: "Periksa koneksi", exact: true }).click();
  await expect(page.getByText("Fixture subscription ready")).toHaveCount(2);
  await page.getByRole("button", { name: "Gunakan subscription", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Simpan model subscription", exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Gunakan subscription", exact: true }).click();
  await expect(page.getByRole("button", { name: "Simpan model subscription", exact: true })).toHaveCount(2);
  await page.getByLabel("PRD", { exact: true }).selectOption({ label: "ChatGPT lewat Codex · default" });
  await page.getByRole("button", { name: "Simpan pilihan", exact: true }).click();
  await page.reload();
  await expect(page.getByLabel("PRD", { exact: true })).toHaveValue(/.+/);
  await page.setViewportSize({ width: 390, height: 844 });
  const settingsWidth = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(settingsWidth.scroll).toBeLessThanOrEqual(settingsWidth.client);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: result.projectName, exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: result.projectName, exact: true }),
  ).toBeVisible();
  // Returning users do not have a name field; login must not submit name="".
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill("browser@fixture.local");
  await page
    .getByLabel("Password", { exact: false })
    .fill("Fixture-only-password-2026");
  await page
    .getByRole("button", { name: "Masuk ke workspace", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: result.projectName, exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const size = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(size.scroll).toBeLessThanOrEqual(size.client);
  await expect(
    page.getByRole("button", { name: "Buka navigasi", exact: true }),
  ).toBeVisible();
});

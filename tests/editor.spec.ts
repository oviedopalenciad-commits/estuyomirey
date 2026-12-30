import { test, expect } from "@playwright/test";

test("the animation workspace edits, keys, plays and persists a pose", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Estudio Mirey/);
  await expect(page.getByRole("heading", { name: /ESTUDIO MIREY/i })).toBeVisible();
  const canvas = page.locator("#stage");
  await expect(canvas).toBeVisible();
  await expect(page.locator("#play")).toBeVisible();

  const keys = page.locator(".key-dot");
  await expect(keys).toHaveCount(1);
  await page.locator("#scrubber").fill("18");
  await page.locator("#rightShoulder").fill("42");
  await page.locator("#add-key").click();
  await expect(keys).toHaveCount(2);
  await expect(page.locator("#out-rightShoulder")).toHaveText("42°");

  await page.locator("#play").click();
  await page.waitForTimeout(280);
  await page.locator("#play").click();
  await expect(page.locator("#play")).toHaveText("▶");

  await page.reload();
  await expect(page.locator(".key-dot")).toHaveCount(2);
  await expect(page.locator("#project-name")).toHaveValue("Mi primera escena");
});

test("project export creates a portable JSON file", async ({ page }) => {
  await page.goto("/");
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#export").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.mirey\.json$/);
});
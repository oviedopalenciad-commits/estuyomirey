import { test, expect } from "@playwright/test";

test("workspace scenes preserve independent state and survive reload", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await expect(page.locator("#scene-select")).toBeVisible();
  await page.locator('[data-tab="guion"]').click();

  await page.locator("#script").fill("0.0  brazos reposo");
  await page.evaluate(() => document.querySelector("#script")?.dispatchEvent(new Event("input", { bubbles: true })));
  await page.evaluate(() => (window as any).__anim.run("mover torso 11", true));

  await page.locator("#scene-new").click();
  await expect(page.locator("#scene-select option")).toHaveCount(2);
  await expect(page.locator("#script")).toHaveValue("");

  await page.locator("#scene-select").selectOption({ index: 0 });
  await expect(page.locator("#script")).toHaveValue("0.0  brazos reposo");
  const restored = await page.evaluate(() => (window as any).__anim.S.man.torso);
  expect(restored).toBe(11);

  await page.locator("#scene-select").selectOption({ index: 1 });
  await page.locator("#scene-duplicate").click();
  await expect(page.locator("#scene-select option")).toHaveCount(3);
  await page.locator("#scene-delete").click();
  await expect(page.locator("#scene-select option")).toHaveCount(2);

  const activeSceneId = await page.locator("#scene-select").inputValue();
  await page.reload();
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await expect(page.locator("#scene-select option")).toHaveCount(2);
  await expect(page.locator("#scene-select")).toHaveValue(activeSceneId);
});
import { test, expect } from "@playwright/test";

test("the Claude animator is the active application", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/nada-personal\/index\.html$/);
  await expect(page).toHaveTitle(/Animador Nada Personal/);
  await expect(page.locator("#stage")).toBeVisible();
  await expect(page.locator(".return-mirey")).toHaveCount(0);
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await expect(page.locator('[role="tab"]')).toHaveCount(9);
  await expect(page.locator("#p-hablar")).toBeVisible();
});

test("character expressions and gesture controls are interactive", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="cara"]').click();
  await expect(page.locator("#p-cara")).toBeVisible();
  await page.evaluate(() => (window as any).__anim.run("expresion feliz"));
  await expect.poll(() => page.evaluate(() => (window as any).__anim.S.expr)).toBe("feliz");
  await page.locator('[data-tab="brazos"]').click();
  await expect(page.locator("#g-arms button").first()).toBeVisible();
});

test("projects autosave locally and expose import/export controls", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await expect(page.locator("#project-export")).toBeVisible();
  await expect(page.locator("#project-import")).toBeVisible();
  await page.locator('[data-tab="guion"]').click();
  await page.locator("#script").fill("0.0  expresion feliz\n1.0  brazos saludar");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("nada-personal.project.v1"))).toContain("nada-personal-project");
  await page.locator("#project-export").click();
});

test("the script player and video recording controls are available", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="guion"]').click();
  await expect(page.locator("#play")).toBeVisible();
  await expect(page.locator("#recScript")).toBeVisible();
  await expect(page.locator("#rec")).toBeVisible();
  await expect(page.locator("#audio")).toHaveAttribute("accept", "audio/*");
});

test("custom character parts can be selected for import", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="piezas"]').click();
  await expect(page.locator("#files")).toHaveAttribute("multiple", "");
  await expect(page.locator("#files")).toHaveAttribute("accept", ".png,.jpg,.jpeg,.webp,.zip");
});

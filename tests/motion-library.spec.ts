import { test, expect } from "@playwright/test";

test("saved motion clips can be inserted into the current timeline", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="guion"]').click();

  await page.evaluate(() => {
    const a = (window as any).__anim;
    a.run("mover brazo_izq 25", true);
    (window as any).__timeline.addKey();
  });
  await page.locator("#np-scrub").evaluate((el: HTMLInputElement) => {
    el.value = "200";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.evaluate(() => {
    const a = (window as any).__anim;
    a.run("mover brazo_izq 75", true);
    (window as any).__timeline.addKey();
  });

  await page.waitForFunction(() => Boolean((window as any).__motionLibrary?.loaded));
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => (window as any).__motionLibrary)).toMatchObject({mounted:true});
  await page.locator("#motion-name").fill("Saludo corto");
  await page.locator("#motion-save").click();
  await expect(page.locator("#motion-select option")).toHaveCount(1);
  await expect(page.locator("#motion-select")).toContainText("Saludo corto");

  await page.locator("#motion-insert").click();
  const timeline = await page.evaluate(() => (window as any).__timeline.export());
  expect(timeline.keys).toHaveLength(4);
  const times = timeline.keys.map((key: any) => key.time);
  expect(new Set(times).size).toBe(4);
  expect(timeline.duration).toBeGreaterThan(4);

  await page.reload();
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="guion"]').click();
  await expect(page.locator("#motion-select option")).toHaveCount(1);
  await expect(page.locator("#motion-select")).toContainText("Saludo corto");
});
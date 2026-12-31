import { test, expect } from "@playwright/test";

test("timeline creates, interpolates and persists character pose keys", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="guion"]').click();
  await expect(page.locator("#np-timeline")).toBeVisible();

  await page.locator("#np-add-key").click();
  await expect(page.locator("#np-key-count")).toHaveText("1 claves");

  await page.evaluate(() => (window as any).__anim.run("mover brazo_izq 80", true));
  await page.waitForTimeout(300);
  await page.locator("#np-scrub").evaluate((el: HTMLInputElement) => { el.value = "300"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.locator("#np-add-key").click();
  await expect(page.locator("#np-key-count")).toHaveText("2 claves");

  await page.locator("#np-scrub").evaluate((el: HTMLInputElement) => { el.value = "150"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await expect.poll(() => page.evaluate(() => (window as any).__anim.S.man.brazo_izq)).toBeGreaterThan(10);
  await expect.poll(() => page.evaluate(() => (window as any).__anim.S.man.brazo_izq)).toBeLessThan(80);

  await expect.poll(() => page.evaluate(() => localStorage.getItem("nada-personal.project.v1"))).toContain('"timeline"');
  const timeline = await page.evaluate(() => (window as any).__timeline.export());
  expect(timeline.version).toBe(1);
  expect(timeline.keys).toHaveLength(2);
});


test("timeline keeps discrete body modes separate from numeric spring controls", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="guion"]').click();

  await page.evaluate(() => {
    const a = (window as any).__anim;
    a.run("torso inclinar_izquierda", true);
    a.run("cabeza negar", true);
    a.run("mover torso -12", true);
    a.run("mover cabeza 18", true);
  });
  await page.locator("#np-add-key").click();

  await page.evaluate(() => {
    const a = (window as any).__anim;
    a.run("torso inclinar_derecha", true);
    a.run("cabeza asentir", true);
    a.run("mover torso 12", true);
    a.run("mover cabeza -18", true);
  });
  await page.locator("#np-scrub").evaluate((el: HTMLInputElement) => {
    el.value = "300";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#np-add-key").click();

  await page.locator("#np-scrub").evaluate((el: HTMLInputElement) => {
    el.value = "150";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const result = await page.evaluate(() => {
    const s = (window as any).__anim.S;
    return { torsoMode: s.torso, headMode: s.head, torsoManual: s.man.torso, headManual: s.man.cabeza };
  });
  expect(["inclinar_izquierda", "inclinar_derecha"]).toContain(result.torsoMode);
  expect(["negar", "asentir"]).toContain(result.headMode);
  expect(typeof result.torsoManual).toBe("number");
  expect(typeof result.headManual).toBe("number");
  expect(result.torsoManual).toBeGreaterThan(-12);
  expect(result.torsoManual).toBeLessThan(12);
});

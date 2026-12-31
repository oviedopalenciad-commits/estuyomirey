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

test("timeline keyframes can be dragged and restored with undo", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="guion"]').click();
  await page.evaluate(() => {
    (window as any).__anim.run("mover brazo_izq 30", true);
    (window as any).__timeline.addKey();
  });
  await page.locator("#np-scrub").evaluate((el: HTMLInputElement) => {
    el.value = "200";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.evaluate(() => {
    (window as any).__anim.run("mover brazo_izq 80", true);
    (window as any).__timeline.addKey();
  });
  const before = await page.evaluate(() => (window as any).__timeline.export().keys[1].time);
  const marker = page.locator(".np-key-marker").nth(1);
  const box = await marker.boundingBox();
  if (!box) throw new Error("No se encontró el marcador de la segunda clave.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const draggingIndex = await page.locator('.np-tl-track').getAttribute('data-dragging-key');
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
  const draggedTime = await page.locator('.np-tl-track').getAttribute('data-last-drag-time');
  await page.mouse.up();
  const after = await page.evaluate(() => (window as any).__timeline.export().keys[1].time);
  expect(draggingIndex).toBe('1');
  expect(Number(draggedTime)).toBeGreaterThan(before);
  expect(after).toBeGreaterThan(before);

  await page.locator("#history-undo").click();
  const restored = await page.evaluate(() => (window as any).__timeline.export().keys[1].time);
  expect(restored).toBe(before);

  await page.locator('.np-key-marker').nth(1).click();
  const selected = await page.evaluate(() => (window as any).__timeline.getPlayhead());
  expect(selected).toBe(before);
});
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
  const trackBox = await page.locator("#np-track").boundingBox();
  if (!trackBox) throw new Error("No se encontró la pista de animación.");
  await page.dragAndDrop(".np-key-marker:nth-of-type(2)", "#np-track", {
    targetPosition: { x: trackBox.width * .5, y: trackBox.height / 2 }
  });
  const after = await page.evaluate(() => (window as any).__timeline.export().keys[1].time);
  expect(after).toBeGreaterThan(before);

  await page.locator("#history-undo").click();
  const restored = await page.evaluate(() => (window as any).__timeline.export().keys[1].time);
  expect(restored).toBe(before);

  await page.locator('.np-key-marker').nth(1).click();
  const selected = await page.evaluate(() => (window as any).__timeline.getPlayhead());
  expect(selected).toBe(before);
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

  await page.locator("#np-scrub").evaluate((el: HTMLInputElement) => {
    el.value = "300";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.evaluate(() => {
    const a = (window as any).__anim;
    a.run("torso inclinar_derecha", true);
    a.run("cabeza asentir", true);
    a.run("mover torso 12", true);
    a.run("mover cabeza -18", true);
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

test("keyframe easing is editable and persists with the project", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="guion"]').click();
  await page.locator("#np-add-key").click();
  await page.locator("#np-scrub").evaluate((el: HTMLInputElement) => {
    el.value = "200";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.evaluate(() => (window as any).__timeline.addKey());
  await page.locator("#np-easing").selectOption("easeIn");
  let timeline = await page.evaluate(() => (window as any).__timeline.export());
  expect(timeline.keys[1].easing).toBe("easeIn");

  await page.reload();
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="guion"]').click();
  await page.locator("#np-scrub").evaluate((el: HTMLInputElement) => {
    el.value = "200";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(page.locator("#np-easing")).toHaveValue("easeIn");
  timeline = await page.evaluate(() => (window as any).__timeline.export());
  expect(timeline.keys[1].easing).toBe("easeIn");
});
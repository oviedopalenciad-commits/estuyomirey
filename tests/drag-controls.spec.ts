import { test, expect } from "@playwright/test";

test("dragging a wrist solves and updates the corresponding arm joints", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  const point = await page.evaluate(() => {
    const a = (window as any).__anim;
    const canvas = document.querySelector("#stage") as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const wrist = a.armGeo(0).w;
    const x = canvas.width / 2 + a.C.s * (wrist[0] - a.C.cx + a.S.x);
    const y = canvas.height / 2 + a.C.s * (wrist[1] - a.C.cy);
    return { x: rect.left + x * rect.width / canvas.width, y: rect.top + y * rect.height / canvas.height };
  });

  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 34, point.y - 24, { steps: 5 });
  await page.mouse.up();

  const result = await page.evaluate(() => {
    const a = (window as any).__anim;
    return { shoulder: a.S.man.brazo_izq, elbow: a.S.man.codo_izq };
  });
  expect(typeof result.shoulder).toBe("number");
  expect(typeof result.elbow).toBe("number");
  expect(result.shoulder).not.toBe(10);
});
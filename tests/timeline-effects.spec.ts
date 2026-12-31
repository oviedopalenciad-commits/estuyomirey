import { test, expect } from "@playwright/test";

test("blink action creates a short editable eyelid key sequence", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready && (window as any).__timeline));
  const result = await page.evaluate(() => {
    const t=(window as any).__timeline;
    const ok=t.addBlink();
    return {ok,keys:t.export().keys.map((key:any)=>({time:key.time,aperture:key.pose.manual.parpado}))};
  });
  expect(result.ok).toBe(true);
  expect(result.keys).toHaveLength(3);
  expect(result.keys.map((key:any)=>key.aperture)).toEqual([100,0,100]);
  expect(result.keys[1].time-result.keys[0].time).toBeCloseTo(0.08,2);
});

test("follow-through adds an overshoot and a settling key", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready && (window as any).__timeline));
  const result = await page.evaluate(() => {
    const a=(window as any).__anim,t=(window as any).__timeline;
    a.run("mover torso 0",true);t.addKey();
    const scrub=document.querySelector<HTMLInputElement>("#np-scrub")!;
    scrub.value="100";scrub.dispatchEvent(new Event("input",{bubbles:true}));
    a.run("mover torso 10",true);t.addKey();
    const ok=t.addFollowThrough(),keys=t.export().keys;
    return {ok,keys:keys.map((key:any)=>({time:key.time,torso:key.pose.manual.torso}))};
  });
  expect(result.ok).toBe(true);
  const overshoot=result.keys.find((key:any)=>Math.abs(key.time-1.08)<0.01);
  const settle=result.keys.find((key:any)=>Math.abs(key.time-1.22)<0.01);
  expect(overshoot.torso).toBeGreaterThan(10);
  expect(settle.torso).toBeCloseTo(10,1);
});

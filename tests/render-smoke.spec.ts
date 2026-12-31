import { test, expect } from "@playwright/test";

test("front-view character rig renders with finite vertical scaling", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  const stats=await page.evaluate(()=>{
    const a=(window as any).__anim,canvas=document.querySelector("canvas#stage")!,ctx=canvas.getContext("2d")!;
    const pixels=ctx.getImageData(Math.floor(canvas.width*.40),Math.floor(canvas.height*.20),Math.floor(canvas.width*.20),Math.floor(canvas.height*.65)).data;
    const colors=new Set<string>();
    for(let i=0;i<pixels.length;i+=16)colors.add(pixels[i]+","+pixels[i+1]+","+pixels[i+2]);
    return {sy:a.C.sy,colors:colors.size};
  });
  expect(Number.isFinite(stats.sy)).toBe(true);
  expect(stats.sy).toBeGreaterThan(0);
  expect(stats.colors).toBeGreaterThan(20);
});

import { test, expect } from "@playwright/test";

test("lower-body overlay composes leg joints without replacing face or upper-body pose", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready && (window as any).__timeline));
  const result = await page.evaluate(() => {
    const a=(window as any).__anim,t=(window as any).__timeline;
    a.C.shL=-20;
    a.S.man.pierna_izq=0;
    t.addKey();
    const scrub=document.querySelector<HTMLInputElement>("#np-scrub")!;
    scrub.value="100";scrub.dispatchEvent(new Event("input",{bubbles:true}));
    t.addKey();
    const clip=t.export();
    for(const key of clip.keys){
      key.pose.manual.pierna_izq=25;
      key.pose.manual.hombro_izq=70;
      key.pose.state.legs="caminar_en_el_sitio";
    }
    const ok=t.composeOverlay(clip,0,"lower");
    const first=t.export().keys.find((key:any)=>Math.abs(key.time)<.001);
    return {ok,leg:first.pose.manual.pierna_izq,shoulder:first.pose.manual.hombro_izq,legs:first.pose.state.legs,expression:first.pose.state.expr};
  });
  expect(result.ok).toBe(true);
  expect(result.leg).toBe(25);
  expect(result.shoulder).toBe(20);
  expect(result.legs).toBe("caminar_en_el_sitio");
  expect(result.expression).toBe("neutral");
});

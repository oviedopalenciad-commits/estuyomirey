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
test("head and torso handles update manual articulation without changing character assets", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  const head = await page.evaluate(() => {
    const a=(window as any).__anim,C=a.C,S=a.S,canvas=document.querySelector("canvas#stage")!,rect=canvas.getBoundingClientRect();
    const body=(x:number,y:number)=>{const r=C.lean*Math.PI/180,dx=(x-208)*C.sx,dy=(y-600)*C.sy;return [208+C.bx+dx*Math.cos(r)-dy*Math.sin(r),600+C.by+(C.hop||0)+dx*Math.sin(r)+dy*Math.cos(r)];};
    const pivot=body(208+C.hx,255+C.hy),start=body(208+C.hx+38,255+C.hy),angle=15*Math.PI/180,target=[pivot[0]+38*Math.cos(angle),pivot[1]+38*Math.sin(angle)];
    const screen=(p:number[])=>[rect.left+((p[0]-C.cx+S.x)*C.s+canvas.width/2)*rect.width/canvas.width,rect.top+((p[1]-C.cy)*C.s+canvas.height/2)*rect.height/canvas.height];
    return {start:screen(start),target:screen(target),metrics:{rect:{width:rect.width,height:rect.height,left:rect.left,top:rect.top},canvas:{width:canvas.width,height:canvas.height},scale:C.s,cx:C.cx,cy:C.cy}};
  });
  expect(head.start.every(Number.isFinite), JSON.stringify(head.metrics)).toBe(true);
  await page.mouse.move(head.start[0],head.start[1]);await page.mouse.down();await page.mouse.move(head.target[0],head.target[1],{steps:4});await page.mouse.up();
  const headValue=await page.evaluate(()=>((window as any).__anim.S.man.cabeza));
  expect(headValue).toBeGreaterThan(5);expect(headValue).toBeLessThan(22);

  const torso = await page.evaluate(() => {
    const a=(window as any).__anim,C=a.C,S=a.S,canvas=document.querySelector("canvas#stage")!,rect=canvas.getBoundingClientRect();
    const body=(x:number,y:number)=>{const r=C.lean*Math.PI/180,dx=(x-208)*C.sx,dy=(y-600)*C.sy;return [208+C.bx+dx*Math.cos(r)-dy*Math.sin(r),600+C.by+(C.hop||0)+dx*Math.sin(r)+dy*Math.cos(r)];};
    const pivot=body(208,600),start=body(260,520),angle=Math.atan2(-80,52)+8*Math.PI/180,target=[pivot[0]+Math.hypot(52,80)*Math.cos(angle),pivot[1]+Math.hypot(52,80)*Math.sin(angle)];
    const screen=(p:number[])=>[rect.left+((p[0]-C.cx+S.x)*C.s+canvas.width/2)*rect.width/canvas.width,rect.top+((p[1]-C.cy)*C.s+canvas.height/2)*rect.height/canvas.height];
    return {start:screen(start),target:screen(target)};
  });
  await page.mouse.move(torso.start[0],torso.start[1]);await page.mouse.down();await page.mouse.move(torso.target[0],torso.target[1],{steps:4});await page.mouse.up();
  const torsoValue=await page.evaluate(()=>((window as any).__anim.S.man.torso));
  expect(torsoValue).toBeGreaterThan(2);expect(torsoValue).toBeLessThan(15);
});

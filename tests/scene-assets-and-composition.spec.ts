import { test, expect } from "@playwright/test";

test("custom background and foreground media persist per scene in IndexedDB", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.waitForFunction(() => Boolean((window as any).__sceneAssets));
  const encoded = await page.evaluate(() => { const canvas=document.createElement("canvas");canvas.width=4;canvas.height=4;const ctx=canvas.getContext("2d")!;ctx.fillStyle="#b45a36";ctx.fillRect(0,0,4,4);return canvas.toDataURL("image/png").split(",")[1]; });
  const png = Buffer.from(encoded, "base64");
  await page.locator("#np-bg-file").setInputFiles({ name: "fondo.png", mimeType: "image/png", buffer: png });
  await expect(page.locator("#np-assets-status")).toContainText("guardada en IndexedDB");
  const firstScene = await page.evaluate(() => (window as any).__projectWorkspace.activeSceneId);
  const firstKey = await page.evaluate(async (id) => {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("nada-personal-assets", 1);
      request.onsuccess = () => {
        const tx = request.result.transaction("media");
        const get = tx.objectStore("media").get(id + ":background");
        get.onsuccess = () => resolve(Boolean(get.result));
        get.onerror = () => reject(get.error);
      };
      request.onerror = () => reject(request.error);
    });
  }, firstScene);
  expect(firstKey).toBe(true);
  const samples=800,sampleRate=8000,wav=Buffer.alloc(44+samples*2);
  wav.write("RIFF",0);wav.writeUInt32LE(wav.length-8,4);wav.write("WAVE",8);wav.write("fmt ",12);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(samples*2,40);
  for(let i=0;i<samples;i++)wav.writeInt16LE(Math.round(Math.sin(2*Math.PI*440*i/sampleRate)*1000),44+i*2);
  await page.locator("#audio").setInputFiles({ name: "voz.wav", mimeType: "audio/wav", buffer: wav });
  await page.waitForFunction(() => (window as any).__anim.audioDuration() > 0);
  await page.waitForFunction(async (id) => new Promise(resolve => {const request=indexedDB.open("nada-personal-assets",1);request.onsuccess=()=>{const get=request.result.transaction("media").objectStore("media").get(id+":audio");get.onsuccess=()=>resolve(Boolean(get.result));};}), firstScene);
  await page.locator("#files").setInputFiles({ name: "boca_A.png", mimeType: "image/png", buffer: png });
  await page.waitForFunction(async (id) => new Promise(resolve => {const request=indexedDB.open("nada-personal-assets",1);request.onsuccess=()=>{const get=request.result.transaction("media").objectStore("media").get(id+":parts");get.onsuccess=()=>resolve(Array.isArray(get.result)&&get.result.length===1);};}), firstScene);
  await page.locator("#np-layer-character").uncheck();
  await page.waitForFunction(async (id) => new Promise(resolve => {const request=indexedDB.open("nada-personal-assets",1);request.onsuccess=()=>{const get=request.result.transaction("media").objectStore("media").get(id+":settings");get.onsuccess=()=>resolve(get.result?.showCharacter===false);};}), firstScene);
  const exported = await page.evaluate(async (id) => (window as any).__sceneAssets.exportWorkspace([id]), firstScene);
  expect(exported[firstScene].background).toMatch(/^data:image\/png;base64,/);
  expect(exported[firstScene].settings.showCharacter).toBe(false);
  expect(exported[firstScene].parts).toHaveLength(1);
  expect(exported[firstScene].parts[0].name).toBe("boca_A.png");
  expect(exported[firstScene].audio).toMatch(/^data:audio\/wav;base64,/);
  await page.evaluate(async (assets) => (window as any).__sceneAssets.importWorkspace(assets,["copied-scene"]), { "copied-scene": exported[firstScene] });
  const copiedAsset = await page.evaluate(async () => new Promise((resolve, reject) => {
    const request=indexedDB.open("nada-personal-assets",1);
    request.onsuccess=()=>{const get=request.result.transaction("media").objectStore("media").get("copied-scene:background");get.onsuccess=()=>resolve(Boolean(get.result));get.onerror=()=>reject(get.error);};
    request.onerror=()=>reject(request.error);
  }));
  expect(copiedAsset).toBe(true);
  const copiedAudio = await page.evaluate(async () => new Promise((resolve, reject) => {
    const request=indexedDB.open("nada-personal-assets",1);
    request.onsuccess=()=>{const get=request.result.transaction("media").objectStore("media").get("copied-scene:audio");get.onsuccess=()=>resolve(Boolean(get.result));get.onerror=()=>reject(get.error);};
    request.onerror=()=>reject(request.error);
  }));
  expect(copiedAudio).toBe(true);

  await page.evaluate(()=>{const a=(window as any).__anim;a.run("mover pierna_izq 20",true);a.run("mover parpado 30",true);});
  await page.locator("#scene-duplicate").click();
  await page.waitForFunction((id) => (window as any).__projectWorkspace.activeSceneId !== id, firstScene);
  const duplicateScene = await page.evaluate(() => (window as any).__projectWorkspace.activeSceneId);
  expect(duplicateScene).not.toBe(firstScene);
  await expect(page.locator("#np-layer-character")).not.toBeChecked();
  expect(await page.evaluate(() => (window as any).__anim.S.man.pierna_izq)).toBe(20);
  expect(await page.evaluate(() => (window as any).__anim.S.man.parpado)).toBe(30);
  const duplicateHasBackground = await page.evaluate(async (id) => new Promise((resolve, reject) => {
    const request=indexedDB.open("nada-personal-assets",1);
    request.onsuccess=()=>{const get=request.result.transaction("media").objectStore("media").get(id+":background");get.onsuccess=()=>resolve(Boolean(get.result));get.onerror=()=>reject(get.error);};
    request.onerror=()=>reject(request.error);
  }), duplicateScene);
  expect(duplicateHasBackground).toBe(true);
  await page.waitForFunction(() => (window as any).__anim.audioDuration() > 0);

  await page.locator("#scene-new").click();
  await page.waitForFunction((id) => (window as any).__projectWorkspace.activeSceneId !== id, firstScene);
  await expect(page.locator("#np-assets-status")).toContainText("Medios, audio y ajustes de esta escena");
  const secondScene = await page.evaluate(() => (window as any).__projectWorkspace.activeSceneId);
  expect(secondScene).not.toBe(firstScene);
  await expect.poll(() => page.evaluate(() => (window as any).__anim.audioDuration())).toBe(0);
  expect(await page.evaluate(() => (window as any).__anim.customPartsCount())).toBe(0);
  const secondHasBackground = await page.evaluate(async (id) => {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("nada-personal-assets", 1);
      request.onsuccess = () => {
        const get = request.result.transaction("media").objectStore("media").get(id + ":background");
        get.onsuccess = () => resolve(Boolean(get.result));
        get.onerror = () => reject(get.error);
      };
      request.onerror = () => reject(request.error);
    });
  }, secondScene);
  expect(secondHasBackground).toBe(false);
  await page.locator("#scene-select").selectOption(firstScene);
  await page.waitForFunction(() => (window as any).__anim.audioDuration() > 0);
  expect(await page.evaluate(() => (window as any).__anim.S.man.pierna_izq)).toBe(20);
  expect(await page.evaluate(() => (window as any).__anim.S.man.parpado)).toBe(30);
  await expect.poll(() => page.evaluate(() => (window as any).__anim.customPartsCount())).toBe(1);
  await expect(page.locator("#np-assets-status")).toContainText("Medios, audio y ajustes de esta escena");
});

test("saved motion can be composed over selected body channels", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await page.waitForFunction(() => Boolean((window as any).__anim?.ready));
  await page.locator('[data-tab="guion"]').click();
  await page.evaluate(() => {
    const a = (window as any).__anim, t = (window as any).__timeline;
    a.run("expresion sorprendido", true);a.S.man.parpado=100;
    t.addKey();
    const range = document.querySelector<HTMLInputElement>("#np-scrub")!;
    range.value = "100"; range.dispatchEvent(new Event("input", { bubbles: true }));
    a.run("expresion triste", true);a.S.man.parpado=0;t.addKey();
  });
  await page.waitForFunction(() => Boolean((window as any).__motionLibrary?.loaded));
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => (window as any).__motionLibrary)).toMatchObject({mounted:true});
  await page.locator("#motion-name").fill("Expresión");
  await page.locator("#motion-save").click();
  await page.locator("#motion-channel").selectOption("face");
  await page.locator("#motion-compose").click();
  const result = await page.evaluate(() => (window as any).__timeline.export());
  expect(result.keys.length).toBeGreaterThanOrEqual(2);
  expect(result.keys.some((key: any) => key.pose.state.expr === "sorprendido")).toBe(true);
  expect(result.keys.some((key: any) => key.pose.state.expr === "triste")).toBe(true);
  expect(result.keys.some((key: any) => key.pose.manual.parpado === 100)).toBe(true);
  expect(result.keys.some((key: any) => key.pose.manual.parpado === 0)).toBe(true);
});

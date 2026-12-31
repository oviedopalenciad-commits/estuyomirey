import { test, expect } from "@playwright/test";
import { stat } from "node:fs/promises";

test("the animation workspace edits, keys, plays and persists a pose", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Estudio Mirey/);
  await expect(page.locator(".brand strong")).toBeVisible();
  const canvas = page.locator("#stage");
  await expect(canvas).toBeVisible();
  await expect(page.locator("#play")).toBeVisible();

  const keys = page.locator(".key-dot");
  await expect(keys).toHaveCount(1);
  await page.locator("#scrubber").evaluate((el) => { const input = el as HTMLInputElement; input.value = "18"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.locator("#rightShoulder").evaluate((el) => { const input = el as HTMLInputElement; input.value = "42"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.locator("#add-key").click();
  await expect(keys).toHaveCount(2);
  await expect(page.locator("#out-rightShoulder")).toHaveText("42°");

  await page.locator("#play").click();
  await page.waitForTimeout(280);
  await page.locator("#play").click();
  await expect(page.locator("#play")).toHaveText("▶");

  await page.reload();
  await expect(page.locator(".key-dot")).toHaveCount(2);
  await expect(page.locator("#project-name")).toHaveValue("Mi primera escena");
});

test("project export creates a portable JSON file", async ({ page }) => {
  await page.goto("/");
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#export").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.mirey\.json$/);
});

test("the character's wrist handle can be dragged in the viewport", async ({ page }) => {
  await page.goto("/");
  await page.locator("#scrubber").evaluate((el) => { const input = el as HTMLInputElement; input.value = "10"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  const canvas = page.locator("#stage");
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  const width = box!.width, height = box!.height;
  const scale = Math.min(width / 900, height / 640);
  const offsetX = (width - 900 * scale) / 2;
  const offsetY = (height - 640 * scale) / 2;
  const startX = box!.x + offsetX + 498 * scale;
  const startY = box!.y + offsetY + 416 * scale;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 30, startY - 18, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator("#out-rightShoulder")).not.toHaveText("0°");
  await page.locator("#add-key").click();
  await expect(page.locator(".key-dot")).toHaveCount(2);
});


test("keyframes support saved easing curves and interpolate poses", async ({ page }) => {
  await page.goto("/");
  await page.locator("#scrubber").evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = "24";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#rightShoulder").evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = "60";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#add-key").click();
  await expect(page.locator("#key-easing")).toBeEnabled();
  await page.locator("#key-easing").selectOption("easeOut");
  await page.reload();

  await page.getByRole("button", { name: "Ir al fotograma clave 24" }).click();
  await expect(page.locator("#key-easing")).toHaveValue("easeOut");
  await page.locator("#scrubber").evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = "12";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(page.locator("#out-rightShoulder")).toHaveText("45°");
});


test("a short animation exports as a playable WebM download", async ({ page }) => {
  await page.goto("/");
  await page.locator("#duration").fill("24");
  await page.locator("#duration").press("Enter");
  const downloadPromise = page.waitForEvent("download", { timeout: 15000 });
  await page.locator("#render-video").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.webm$/);
  const path = await download.path();
  expect(path).toBeTruthy();
  expect((await stat(path!)).size).toBeGreaterThan(1000);
  await expect(page.locator("#render-video")).toBeEnabled();
  await expect(page.locator("#frame-label")).toHaveText("F 000");
});


test("keyframes can be repositioned on the timeline and remain saved", async ({ page }) => {
  await page.goto("/");
  await page.locator("#scrubber").evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = "24";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#rightShoulder").evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = "45";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#add-key").click();

  const track = await page.locator("#track").boundingBox();
  expect(track).not.toBeNull();
  const startX = track!.x + track!.width * 24 / 239;
  const targetX = track!.x + track!.width * 72 / 239;
  const y = track!.y + 18;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(targetX, y, { steps: 8 });
  await page.mouse.up();

  await expect(page.getByRole("button", { name: "Ir al fotograma clave 72" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Ir al fotograma clave 72" }).click();
  await expect(page.locator("#out-rightShoulder")).toHaveText("45°");
});


test("character and background layers toggle independently and persist", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-layer="character"]').click();
  await expect(page.locator("#stage")).toHaveAttribute("data-character-visible", "false");
  await page.locator('[data-layer="background"]').click();
  await expect(page.locator(".stage-wrap")).toHaveClass(/background-hidden/);
  const transparentPixel = await page.locator("#stage").evaluate(el => (el as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, 1, 1).data[3]);
  expect(transparentPixel).toBe(0);

  await page.reload();
  await expect(page.locator("#stage")).toHaveAttribute("data-character-visible", "false");
  await expect(page.locator(".stage-wrap")).toHaveClass(/background-hidden/);
  const stillTransparent = await page.locator("#stage").evaluate(el => (el as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, 1, 1).data[3]);
  expect(stillTransparent).toBe(0);

  await page.locator('[data-layer="character"]').click();
  await expect(page.locator("#stage")).toHaveAttribute("data-character-visible", "true");
  await page.locator('[data-layer="background"]').click();
  await expect(page.locator(".stage-wrap")).not.toHaveClass(/background-hidden/);
  const opaquePixel = await page.locator("#stage").evaluate(el => (el as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, 1, 1).data[3]);
  expect(opaquePixel).toBe(255);
});


test("background image assets load, save with the project and render into the canvas", async ({ page }) => {
  await page.goto("/");
  await page.locator("#background-file").setInputFiles({
    name: "escenario.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4o2EDAAMkAUHIPXtlAAAAAElFTkSuQmCC", "base64")
  });
  await expect(page.locator("#background-name")).toHaveText("escenario.png");
  const pixel = () => page.locator("#stage").evaluate(el => Array.from((el as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, 1, 1).data));
  await expect.poll(pixel).toEqual([220, 40, 60, 255]);

  await page.reload();
  await expect(page.locator("#background-name")).toHaveText("escenario.png");
  await expect.poll(pixel).toEqual([220, 40, 60, 255]);
});


test("scenes are independent, persist across reloads and can be duplicated and deleted", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-name").fill("Plano principal");
  await page.locator("#project-name").press("Enter");
  await page.locator("#scrubber").evaluate(el => { const input=el as HTMLInputElement; input.value="24"; input.dispatchEvent(new Event("input",{bubbles:true})); });
  await page.locator("#rightShoulder").fill("55");
  await page.locator("#add-key").click();

  await page.locator("#new-scene").click();
  await expect(page.locator("#scene-list .scene-item")).toHaveCount(2);
  await expect(page.locator("#project-name")).toHaveValue("Escena 02");
  await expect(page.locator(".key-dot")).toHaveCount(1);
  await page.locator("#rightShoulder").fill("-30");
  await page.locator("#add-key").click();

  await page.getByRole("button", { name: "Abrir escena Plano principal" }).click();
  await expect(page.locator("#project-name")).toHaveValue("Plano principal");
  await page.getByRole("button", { name: "Ir al fotograma clave 24" }).click();
  await expect(page.locator("#out-rightShoulder")).toHaveText("55°");

  await page.locator("#duplicate-scene").click();
  await expect(page.locator("#scene-list .scene-item")).toHaveCount(3);
  await expect(page.locator("#project-name")).toHaveValue("Plano principal — copia");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#delete-scene").click();
  await expect(page.locator("#scene-list .scene-item")).toHaveCount(2);
  await page.reload();
  await expect(page.locator("#scene-list .scene-item")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Abrir escena Plano principal" })).toBeVisible();
});

test("workspace export and import preserve all scenes", async ({ page }) => {
  await page.goto("/");
  await page.locator("#new-scene").click();
  await page.locator("#project-name").fill("Secuencia B");
  await page.locator("#project-name").press("Enter");
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#export").click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const fs = await import("node:fs/promises");
  const contents = await fs.readFile(path!, "utf8");
  const workspace = JSON.parse(contents);
  expect(workspace.scenes).toHaveLength(2);
  expect(workspace.scenes.some((scene: { project: { name: string } }) => scene.project.name === "Secuencia B")).toBeTruthy();

  await page.locator("#new-scene").click();
  await page.locator("#import").click();
  await page.locator("#file").setInputFiles({ name: "backup.mirey.json", mimeType: "application/json", buffer: Buffer.from(contents) });
  await expect(page.locator("#scene-list .scene-item")).toHaveCount(2);
  await expect(page.locator("#project-name")).toHaveValue("Secuencia B");
});


test("the torso is positioned below the head and above the pelvis", async ({ page }) => {
  await page.goto("/");
  const torsoPixel = await page.locator("#stage").evaluate(el => {
    const canvas = el as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 900, rect.height / 640);
    const dpr = canvas.width / rect.width;
    const x = Math.round(((rect.width - 900 * scale) / 2 + 450 * scale) * dpr);
    const y = Math.round(((rect.height - 640 * scale) / 2 + 300 * scale) * dpr);
    return Array.from(canvas.getContext("2d")!.getImageData(x, y, 1, 1).data).slice(0, 3);
  });
  expect(torsoPixel).toEqual([53, 51, 46]);
});


test("head and shoulder pivots follow torso rotation instead of separating", async ({ page }) => {
  await page.goto("/");
  const sample = (x: number, y: number) => page.locator("#stage").evaluate((el, point) => {
    const canvas = el as HTMLCanvasElement, rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 900, rect.height / 640), dpr = canvas.width / rect.width;
    const px = Math.round(((rect.width - 900 * scale) / 2 + point.x * scale) * dpr);
    const py = Math.round(((rect.height - 640 * scale) / 2 + point.y * scale) * dpr);
    return Array.from(canvas.getContext("2d")!.getImageData(px, py, 1, 1).data).slice(0, 3);
  }, { x, y });
  const before = await sample(539, 190);
  await page.locator("#torso").fill("25");
  const after = await sample(539, 190);
  expect(after).not.toEqual(before);
  expect(after).toEqual([189, 137, 104]);
});


test("dragging an arm still solves the joint from its rotated shoulder pivot", async ({ page }) => {
  await page.goto("/");
  await page.locator("#torso").fill("25");
  const box = await page.locator("#stage").boundingBox();
  expect(box).not.toBeNull();
  const scale = Math.min(box!.width / 900, box!.height / 640);
  const offsetX = (box!.width - 900 * scale) / 2, offsetY = (box!.height - 640 * scale) / 2;
  const startX = box!.x + offsetX + 601 * scale, startY = box!.y + offsetY + 423 * scale;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 24, startY - 16, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator("#out-rightShoulder")).not.toHaveText("0°");
});


test("knees bend independently, animate, and persist after reload", async ({ page }) => {
  await page.goto("/");
  await page.locator("#leftKnee").evaluate(el => {
    const input = el as HTMLInputElement;
    input.value = "72";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#rightKnee").evaluate(el => {
    const input = el as HTMLInputElement;
    input.value = "28";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(page.locator("#out-leftKnee")).toHaveText("72°");
  await expect(page.locator("#out-rightKnee")).toHaveText("28°");
  await page.locator("#add-key").click();
  await page.reload();
  await expect(page.locator("#out-leftKnee")).toHaveText("72°");
  await expect(page.locator("#out-rightKnee")).toHaveText("28°");
});


test("legacy projects without knee fields open with neutral knees", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("estudio-mirey.project.v1", JSON.stringify({
      schema: 1, name: "Proyecto anterior", fps: 24, duration: 240,
      keyframes: [{ id: "legacy-key", frame: 0, pose: {
        head: 0, torso: 0, leftShoulder: 0, leftElbow: 0,
        rightShoulder: 0, rightElbow: 0, leftHip: 12, rightHip: -8
      }}],
      layers: { character: true, background: true }
    }));
  });
  await page.reload();
  await expect(page.locator("#project-name")).toHaveValue("Proyecto anterior");
  await expect(page.locator("#out-leftKnee")).toHaveText("0°");
  await expect(page.locator("#out-rightKnee")).toHaveText("0°");
  await expect(page.locator("#out-eyeOpen")).toHaveText("100%");
  await expect(page.locator("#out-mouthOpen")).toHaveText("0%");
  await expect(page.locator("#out-brow")).toHaveText("0°");
});


test("ankle handles drag the leg through hip and knee inverse kinematics", async ({ page }) => {
  await page.goto("/");
  const box = await page.locator("#stage").boundingBox();
  expect(box).not.toBeNull();
  const scale = Math.min(box!.width / 900, box!.height / 640);
  const offsetX = (box!.width - 900 * scale) / 2, offsetY = (box!.height - 640 * scale) / 2;
  const startX = box!.x + offsetX + 472 * scale, startY = box!.y + offsetY + 516 * scale;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 22 * scale, startY - 14 * scale, { steps: 8 });
  await page.mouse.up();
  const knee = Number((await page.locator("#out-rightKnee").textContent())?.replace("°", ""));
  const hip = Number((await page.locator("#out-rightHip").textContent())?.replace("°", ""));
  expect(knee + Math.abs(hip)).toBeGreaterThan(1);
});


test("torso and head can be rotated directly with viewport handles", async ({ page }) => {
  await page.goto("/");
  const box = await page.locator("#stage").boundingBox();
  expect(box).not.toBeNull();
  const scale = Math.min(box!.width / 900, box!.height / 640);
  const offsetX = (box!.width - 900 * scale) / 2, offsetY = (box!.height - 640 * scale) / 2;
  const point = (x: number, y: number) => ({ x: box!.x + offsetX + x * scale, y: box!.y + offsetY + y * scale });
  const torso = point(495, 300);
  await page.mouse.move(torso.x, torso.y);
  await page.mouse.down();
  await page.mouse.move(torso.x + 10 * scale, torso.y + 15 * scale, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator("#out-torso")).not.toHaveText("0°");

  const head = await page.evaluate(() => {
    const angle = Number((document.querySelector("#torso") as HTMLInputElement).value) * Math.PI / 180;
    const cx = 450 + 210 * Math.sin(angle), cy = 380 - 210 * Math.cos(angle);
    const x = cx + 34 * Math.cos(angle), y = cy + 34 * Math.sin(angle);
    const rect = document.querySelector("#stage")!.getBoundingClientRect();
    const scale = Math.min(rect.width / 900, rect.height / 640);
    return { x: rect.left + (rect.width - 900 * scale) / 2 + x * scale, y: rect.top + (rect.height - 640 * scale) / 2 + y * scale, scale };
  });
  await page.mouse.move(head.x, head.y);
  await page.mouse.down();
  await page.mouse.move(head.x + 5 * head.scale, head.y + 10 * head.scale, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator("#out-head")).not.toHaveText("0°");
});


test("saved motion clips persist and insert as editable timeline keyframes", async ({ page }) => {
  await page.goto("/");
  await page.locator("#scrubber").evaluate(el => {
    const input=el as HTMLInputElement;input.value="24";input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  await page.locator("#rightShoulder").evaluate(el => {
    const input=el as HTMLInputElement;input.value="42";input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  await page.locator("#add-key").click();
  await page.locator("#scrubber").evaluate(el => {
    const input=el as HTMLInputElement;input.value="72";input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  await page.locator("#rightShoulder").evaluate(el => {
    const input=el as HTMLInputElement;input.value="78";input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  await page.locator("#add-key").click();
  await page.locator("#motion-name").fill("Gesto de saludo");
  await page.locator("#save-motion").click();
  await expect(page.locator("#motion-select")).toContainText("Gesto de saludo");
  await page.reload();
  await expect(page.locator("#motion-select")).toContainText("Gesto de saludo");

  await page.locator("#scrubber").evaluate(el => {
    const input=el as HTMLInputElement;input.value="48";input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  await page.locator("#insert-motion").click();
  await expect(page.locator("#total-frames")).toHaveText("313 fotogramas");
  await expect(page.locator("#track .key-dot")).toHaveCount(6);
  await expect(page.getByRole("button",{name:"Ir al fotograma clave 145"})).toBeVisible();
  await page.reload();
  await expect(page.locator("#total-frames")).toHaveText("313 fotogramas");
  await expect(page.locator("#track .key-dot")).toHaveCount(6);
  await expect(page.getByRole("button",{name:"Ir al fotograma clave 145"})).toBeVisible();
});


test("motion libraries remain isolated by scene and saved clips can be deleted", async ({ page }) => {
  await page.goto("/");
  await page.locator("#motion-name").fill("Paso lateral");
  await page.locator("#save-motion").click();
  await expect(page.locator("#motion-select")).toContainText("Paso lateral");
  await page.locator("#new-scene").click();
  await expect(page.locator("#motion-select")).toContainText("Sin movimientos guardados");
  await page.getByRole("button", { name: "Abrir escena Mi primera escena" }).click();
  await expect(page.locator("#motion-select")).toContainText("Paso lateral");
  await page.locator("#delete-motion").click();
  await expect(page.locator("#motion-select")).toContainText("Sin movimientos guardados");
  await page.reload();
  await expect(page.locator("#motion-select")).toContainText("Sin movimientos guardados");
});


test("personal motion library is shared across scenes and survives reloads", async ({ page }) => {
  await page.goto("/");
  await page.locator("#personal-motion-name").fill("Mirar a un lado");
  await page.locator("#save-personal-motion").click();
  await expect(page.locator("#personal-motion-select")).toContainText("Mirar a un lado");
  await page.locator("#new-scene").click();
  await expect(page.locator("#personal-motion-select")).toContainText("Mirar a un lado");
  await page.locator("#insert-personal-motion").click();
  await expect(page.locator("#total-frames")).toHaveText("264 fotogramas");
  await page.reload();
  await expect(page.locator("#personal-motion-select")).toContainText("Mirar a un lado");
  await expect(page.locator("#total-frames")).toHaveText("264 fotogramas");
  await page.locator("#delete-personal-motion").click();
  await page.reload();
  await expect(page.locator("#personal-motion-select")).toContainText("Biblioteca vacía");
});


test("facial expression controls animate and persist with keyframes", async ({ page }) => {
  await page.goto("/");
  for (const [id,value] of [["eyeOpen","25"],["mouthOpen","64"],["brow","18"]] as const) {
    await page.locator("#"+id).evaluate((el,value) => {
      const input=el as HTMLInputElement;input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));
    },value);
  }
  await expect(page.locator("#out-eyeOpen")).toHaveText("25%");
  await expect(page.locator("#out-mouthOpen")).toHaveText("64%");
  await expect(page.locator("#out-brow")).toHaveText("18°");
  await page.locator("#add-key").click();
  await page.reload();
  await expect(page.locator("#out-eyeOpen")).toHaveText("25%");
  await expect(page.locator("#out-mouthOpen")).toHaveText("64%");
  await expect(page.locator("#out-brow")).toHaveText("18°");
});


test("facial expression presets update controls and can be saved as keyframes", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-expression="surprised"]').click();
  await expect(page.locator("#out-eyeOpen")).toHaveText("100%");
  await expect(page.locator("#out-mouthOpen")).toHaveText("72%");
  await expect(page.locator("#out-brow")).toHaveText("-22°");
  await page.locator('[data-expression="happy"]').click();
  await expect(page.locator("#out-mouthCurve")).toHaveText("18°");
  await expect(page.locator("#out-mouthOpen")).toHaveText("8%");
  await page.locator("#add-key").click();
  await page.reload();
  await expect(page.locator("#out-mouthOpen")).toHaveText("8%");
  await expect(page.locator("#out-mouthCurve")).toHaveText("18°");
  await expect(page.locator("#out-brow")).toHaveText("-8°");
});


test("motion composition overlays selected body channels with a time offset and preserves source components", async ({ page }) => {
  await page.goto("/");
  const setFrame=async(value:number)=>page.locator("#scrubber").evaluate((el,value)=>{
    const input=el as HTMLInputElement;input.value=String(value);input.dispatchEvent(new Event("input",{bubbles:true}));
  },value);
  const setValue=async(id:string,value:number)=>page.locator("#"+id).evaluate((el,value)=>{
    const input=el as HTMLInputElement;input.value=String(value);input.dispatchEvent(new Event("input",{bubbles:true}));
  },value);

  await setFrame(0);
  await setValue("rightShoulder",35);
  await page.locator("#add-key").click();
  await setFrame(24);
  await setValue("rightShoulder",65);
  await page.locator("#add-key").click();
  await page.locator("#motion-name").fill("Base corporal");
  await page.locator("#save-motion").click();

  await setFrame(0);
  await setValue("mouthCurve",-15);
  await setValue("eyeOpen",70);
  await page.locator("#add-key").click();
  await setFrame(24);
  await setValue("mouthCurve",15);
  await setValue("eyeOpen",90);
  await page.locator("#add-key").click();
  await page.locator("#motion-name").fill("Expresión superpuesta");
  await page.locator("#save-motion").click();

  await page.locator("#motion-select").selectOption({label:"Base corporal · 25 f"});
  await page.locator("#compose-overlay-select").selectOption({label:"Expresión superpuesta · 25 f"});
  await page.locator("#compose-channel").selectOption("face");
  await page.locator("#compose-easing").selectOption("easeIn");
  await page.locator("#compose-offset").fill("12");
  await page.locator("#compose-name").fill("Gesto compuesto");
  await page.locator("#compose-motion").click();
  await expect(page.locator("#motion-select")).toContainText("Gesto compuesto");
  await expect(page.locator("#motion-provenance")).toContainText("Base corporal");
  await expect(page.locator("#motion-provenance")).toContainText("Expresión superpuesta");
  await expect(page.locator("#motion-provenance")).toContainText("+12 f");

  await setFrame(0);
  await page.locator("#insert-motion").click();
  await setFrame(12);
  await expect(page.locator("#out-rightShoulder")).toHaveText("50°");
  await expect(page.locator("#out-mouthCurve")).toHaveText("-15°");
  await expect(page.locator("#out-eyeOpen")).toHaveText("70%");
  await setFrame(18);
  await expect(page.locator("#out-mouthCurve")).toHaveText("-11°");
  await page.reload();
  await expect(page.locator("#motion-select")).toContainText("Gesto compuesto");
  await page.locator("#motion-select").selectOption({label:"Gesto compuesto · 37 f"});
  await expect(page.locator("#motion-provenance")).toContainText("Expresión superpuesta");
  await setFrame(12);
  await expect(page.locator("#out-rightShoulder")).toHaveText("50°");
  await expect(page.locator("#out-mouthCurve")).toHaveText("-15°");
  await setFrame(18);
  await expect(page.locator("#out-mouthCurve")).toHaveText("-11°");
});


test("generated blink creates editable open-close-reopen poses and preserves other facial and body channels", async ({ page }) => {
  await page.goto("/");
  for (const [id,value] of [["rightShoulder","38"],["mouthCurve","12"]] as const) {
    await page.locator("#"+id).evaluate((el,value)=>{const input=el as HTMLInputElement;input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));},value);
  }
  await page.locator("#add-key").click();
  await page.locator("#add-blink").click();
  await expect(page.locator("#track .key-dot")).toHaveCount(3);
  await expect(page.locator("#out-eyeOpen")).toHaveText("100%");
  await expect(page.locator("#out-rightShoulder")).toHaveText("38°");
  await expect(page.locator("#out-mouthCurve")).toHaveText("12°");

  const setFrame = async (value:number) => page.locator("#scrubber").evaluate((el,value) => {
    const input=el as HTMLInputElement;input.value=String(value);input.dispatchEvent(new Event("input",{bubbles:true}));
  },value);
  await setFrame(2);
  await expect(page.locator("#out-eyeOpen")).toHaveText("4%");
  await expect(page.locator("#out-rightShoulder")).toHaveText("38°");
  await setFrame(5);
  await expect(page.locator("#out-eyeOpen")).toHaveText("100%");
  await page.reload();
  await setFrame(2);
  await expect(page.locator("#out-eyeOpen")).toHaveText("4%");
  await expect(page.locator("#out-mouthCurve")).toHaveText("12°");
});


test("body follow-through generates editable overshoot recoil and settle poses", async ({ page }) => {
  await page.goto("/");
  const setFrame=async(value:number)=>page.locator("#scrubber").evaluate((el,value)=>{
    const input=el as HTMLInputElement;input.value=String(value);input.dispatchEvent(new Event("input",{bubbles:true}));
  },value);
  const setValue=async(id:string,value:number)=>page.locator("#"+id).evaluate((el,value)=>{
    const input=el as HTMLInputElement;input.value=String(value);input.dispatchEvent(new Event("input",{bubbles:true}));
  },value);
  await setFrame(0);
  await setValue("torso",0);
  await page.locator("#add-key").click();
  await setFrame(24);
  await setValue("torso",20);
  await setValue("head",12);
  await setValue("rightShoulder",40);
  await page.locator("#add-key").click();
  await page.locator("#add-follow-through").click();
  await expect(page.locator("#track .key-dot")).toHaveCount(5);
  await expect(page.locator("#frame-label")).toHaveText("F 027");
  const read=async(id:string)=>Number((await page.locator("#out-"+id).textContent())?.replace("°",""));
  const overshoot=await read("torso");
  expect(overshoot).toBeGreaterThan(20);
  await setFrame(31);
  const recoil=await read("torso");
  expect(recoil).toBeLessThan(20);
  await setFrame(36);
  expect(await read("torso")).toBeCloseTo(20,0);
  await page.reload();
  await setFrame(27);
  expect(await read("torso")).toBeGreaterThan(20);
});



test("feet rotate independently, render at the ankle, and persist through animation keyframes", async ({ page }) => {
  await page.goto("/");
  for (const [id,value] of [["leftFoot","32"],["rightFoot","-24"]] as const) {
    await page.locator("#"+id).evaluate((el,value) => {
      const input=el as HTMLInputElement;input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));
    },value);
  }
  await expect(page.locator("#out-leftFoot")).toHaveText("32°");
  await expect(page.locator("#out-rightFoot")).toHaveText("-24°");
  await page.locator("#add-key").click();
  await page.reload();
  await expect(page.locator("#out-leftFoot")).toHaveText("32°");
  await expect(page.locator("#out-rightFoot")).toHaveText("-24°");
  await page.locator("#neutral-pose").click();
  await expect(page.locator("#out-leftFoot")).toHaveText("0°");
  await expect(page.locator("#out-rightFoot")).toHaveText("0°");
});
 
test("weight transfer shifts the upper-body rig and persists through keyframes", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator("#stage");
  const before = await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  await page.locator("#weightShift").evaluate(el => {
    const input = el as HTMLInputElement;
    input.value = "18";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(page.locator("#out-weightShift")).toHaveText("18 px");
  const shifted = await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  expect(shifted).not.toBe(before);
  await page.locator("#add-key").click();
  await page.reload();
  await expect(page.locator("#weightShift")).toHaveValue("18");
  await expect(page.locator("#out-weightShift")).toHaveText("18 px");
});


test("Nada Personal legacy workspace is available from Mirey with its character assets, action banks, voice and audio tools", async ({ page }) => {
  await page.goto("/nada-personal/index.html");
  await expect(page).toHaveTitle(/Animador Nada Personal/);
  await expect(page.locator(".return-mirey")).toHaveAttribute("href", "/");
  await expect(page.locator("#stage")).toBeVisible();
  await expect(page.locator("#loading")).toBeHidden();
  await expect(page.locator("#say")).toBeVisible();
  await expect(page.locator("#audio")).toHaveAttribute("accept", "audio/*");
  await expect(page.locator("#voice")).toBeVisible();
  await expect(page.locator("#rec")).toBeVisible();
  await page.locator('[role="tab"][data-tab="guion"]').click();
  await expect(page.locator("#script")).toBeVisible();
  expect(await page.locator("#g-arms button").count()).toBeGreaterThan(10);
  expect(await page.locator("#g-expr button").count()).toBeGreaterThan(10);
  const ready = await page.evaluate(() => (window as any).__anim?.ready === true);
  expect(ready).toBeTruthy();
});

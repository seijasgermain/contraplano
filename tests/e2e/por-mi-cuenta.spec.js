// «Por mi cuenta» (diseño aprobado el 17-dic-2026): en cada pestaña del corte se lleva el prompt a otra herramienta y
// se sube el resultado. Lo subido queda como hecho, exacto al corte, y nada llama a la IA.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

// Medios de prueba en tests/e2e/medios (16:9, como el ejemplo): una imagen 1:1 y videos de 12, 10 y 30 s.
function medio(nombre) {
  return { name: nombre, mimeType: nombre.endsWith(".png") ? "image/png" : "video/mp4", buffer: readFileSync(join(import.meta.dirname, "medios", nombre)) };
}
// CAPTURAS=carpeta guarda cómo se ve cada paso (para mostrarlo), sin compararlo.
const foto = async (page, nombre) => { if (process.env.CAPTURAS) await page.locator("#cut-screen, #takes-dialog[open]").first().screenshot({ path: join(process.env.CAPTURAS, nombre + "-" + test.info().project.name + ".png") }); };

async function hastaPrompts(page) {
  await page.goto("/");
  await page.waitForFunction(() => window.contraplano); // La app armada carga como módulo: se espera a que esté lista.
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  // Recién escritos los prompts se abre el Reparto (paso obligatorio antes de los cortes); de ahí, a Cortes.
  await expect(page.locator("#cast-view")).toBeVisible();
  await page.evaluate(() => window.contraplano.setStage("prompts", true));
  await expect(page.locator(".filter-chip", { hasText: "Todos" })).toBeVisible();
}

let llamadas;
test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  // Sin selector de carpetas (como en el teléfono): lo guardado se descarga.
  await page.addInitScript(() => { delete window.showDirectoryPicker; });
  await sinRedExterna(page);
  llamadas = await apisFalsas(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
  // Leer el saldo no gasta; generar sí: no debe haber ninguna llamada a WaveSpeed que no sea el saldo.
  expect(llamadas.filter((l) => l.ruta.includes("wavespeed") && !l.ruta.endsWith("/balance")), "ninguna generación en WaveSpeed").toEqual([]);
});

test("imagen y video por mi cuenta: llevar, subir y queda hecho y exacto al corte", async ({ page }) => {
  await hastaPrompts(page);
  expect(await page.evaluate(() => app().state.plan.format)).toBe("16:9");
  const duracion = await page.evaluate(() => { const c = app().state.plan.cuts[0]; return Math.round((c.end - c.start) * 1000) / 1000; });
  await page.locator('.cut-row[data-cut-index="1"]').click();
  const corte = page.locator("#cut-screen");
  await expect(corte.locator("#media-dialog")).toBeVisible();
  await corte.locator('label:has(#media-own-mine)').click();
  await expect(corte.locator("#media-own")).toBeVisible();
  await expect(corte.locator("#media-own")).toContainText("Sin IA y sin huella");
  await expect(corte.locator("#media-image-go")).toHaveCount(0);
  await expect(corte.locator("#media-own")).toContainText("16:9");
  await expect(corte.locator("#media-own-copy")).toBeVisible();
  await foto(page, "1-imagen-llevar");

  // Una imagen con otra proporción: avisa y se confirma.
  const otra = medio("otra.png");
  await corte.locator("#media-own-file").setInputFiles(otra);
  await expect(corte.locator("#media-own")).toContainText("300×300 (1:1)");
  await foto(page, "2-imagen-otra-proporcion");
  await corte.locator("#media-own-save").click();
  await expect(corte.locator(".media-own-done")).toContainText("Subido por ti");
  await expect(corte.locator("#media-tab-image .tab-dot")).toHaveAttribute("data-status", "made");
  let log = await page.evaluate(() => app().state.promptLog["1:image"]);
  expect(log.status).toBe("used");
  expect(log.files.at(-1).model).toBe("subido por ti");

  // Video más largo que el corte: se elige desde dónde entra y se guarda exacto, con el entero como «-completo».
  await corte.locator("#media-next").click();
  await expect(corte.locator("#media-video-go")).toBeVisible();
  await corte.locator('label:has(#media-own-mine)').click();
  await expect(corte.locator("#media-own")).toContainText("pide " + Math.ceil(duracion - 0.001) + " s");
  const largo = medio("largo.mp4");
  await corte.locator("#media-own-tool").fill("Kling web");
  await corte.locator("#media-own-file").setInputFiles(largo);
  await expect(corte.locator("#media-own-start")).toBeVisible();
  await corte.locator("#media-own-start").fill("1");
  await foto(page, "3-video-desde-que-segundo");
  await corte.locator("#media-own-save").click();
  await expect(corte.locator(".media-own-done")).toContainText("Subido por ti");
  log = await page.evaluate(() => app().state.promptLog["1:animation"]);
  const ultimo = log.files.at(-1);
  expect(ultimo.model).toBe("subido por ti · Kling web");
  expect(ultimo.full).toContain("-completo");
  expect(ultimo.fullLead).toBe(1);
  expect(Math.abs(ultimo.dur - duracion)).toBeLessThan(0.1);
  await foto(page, "4-video-subido");
  // En la lista del corte dice «Subido».
  expect(await page.evaluate(() => app().state.history.some((h) => h.text.includes("subido por ti")))).toBe(true);
});

test("el presupuesto deja imágenes y video por mi cuenta en US$ 0 y los cortes abren así", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.contraplano); // La app armada carga como módulo: se espera a que esté lista.
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  const card = page.locator("#budget-card");
  await card.locator("summary", { hasText: "Modelos por tarea" }).click();
  await page.waitForTimeout(300); // El aviso «toggle» del plegable llega un momento después del clic.
  await page.locator("#budget-model-imagen").selectOption("mine");
  // La sección queda abierta para elegir la siguiente tarea.
  await expect(page.locator('#budget-card details[data-fold="modelos"]')).toHaveAttribute("open", "");
  await page.locator("#budget-model-video").selectOption("mine");
  await expect(page.locator('.budget-row[data-task="imagen"]')).toContainText("por tu cuenta");
  await expect(page.locator('.budget-row[data-task="imagen"] .budget-row-base')).toHaveText(/US\$\s?0[,.]00/);
  await expect(page.locator('.budget-row[data-task="video"] .budget-row-base')).toHaveText(/US\$\s?0[,.]00/);
  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  // Recién escritos los prompts se abre el Reparto (paso obligatorio antes de los cortes); de ahí, a Cortes.
  await expect(page.locator("#cast-view")).toBeVisible();
  await page.evaluate(() => window.contraplano.setStage("prompts", true));
  await expect(page.locator(".filter-chip", { hasText: "Todos" })).toBeVisible();
  await page.locator('.cut-row[data-cut-index="2"]').click();
  await expect(page.locator("#cut-screen #media-own")).toBeVisible();
  await expect(page.locator("#cut-screen #media-own-mine")).toBeChecked();
  // En un corte suelto se puede volver a la app.
  await page.locator('#cut-screen label:has(#media-own-app)').click();
  await expect(page.locator("#cut-screen #media-image-go")).toBeVisible();
  expect(await page.evaluate(() => app().state.budget.propio.cortes)).toEqual({ "2:imagen": "app" });
});

test("lipsync por mi cuenta: se lleva el audio y el video del corte, y lo subido queda como lipsync", async ({ page }) => {
  await hastaPrompts(page);
  expect(await page.evaluate(() => app().state.plan.format)).toBe("16:9");
  await page.evaluate(() => { app().state.plan.cuts[9].lipsync = true; });
  await page.locator('.cut-row[data-cut-index="10"]').click();
  await page.locator("#cut-tab-lipsync").click();
  const corte = page.locator("#cut-screen");
  await corte.locator('label:has(#media-own-mine)').click();
  await expect(corte.locator("#media-own")).toContainText("Audio del corte");
  await expect(corte.locator("#media-lip-go")).toHaveCount(0);
  const video = medio("lip.mp4");
  await corte.locator("#media-own-file").setInputFiles(video);
  // Dura más que el corte: entra desde el segundo 0 (donde empieza el audio que se llevó) y se guarda exacto.
  await expect(corte.locator("#media-own-start")).toHaveValue("0");
  await corte.locator("#media-own-save").click();
  await expect(corte.locator(".media-own-done")).toContainText("Subido por ti");
  const ultimo = await page.evaluate(() => app().state.promptLog["10:animation"].files.at(-1));
  expect(ultimo.file).toContain("-lipsync");
  expect(ultimo.model).toBe("subido por ti");
});

test("lo subido en el reproductor (y en Drive) queda como hecho en el corte", async ({ page, context }) => {
  await hastaPrompts(page);
  const id = await page.evaluate(() => app().state.id);
  const otra = await context.newPage();
  await otra.goto("/condiciones.html");
  await otra.evaluate((id) => localStorage.setItem("contraplano:subidos:" + id, JSON.stringify([
    { cut: 3, name: "corte-03-subido-ab12c.mp4", kind: "video", at: "2026-12-17T20:00:00Z", drive: "drive123", dur: 4.2 },
  ])), id);
  await expect.poll(() => page.evaluate(() => app().state.promptLog["3:animation"]?.files?.at(-1)?.file)).toBe("corte-03-subido-ab12c.mp4");
  const archivo = await page.evaluate(() => app().state.promptLog["3:animation"].files.at(-1));
  expect(archivo.model).toBe("subido por ti · reproductor");
  expect(archivo.drive).toBe("drive123");
  expect(await page.evaluate((id) => localStorage.getItem("contraplano:subidos:" + id), id)).toBeNull();
});

test("toma larga por mi cuenta: se lleva el prompt y se sube la toma, que se corta en sus cortes", async ({ page }) => {
  await hastaPrompts(page);
  expect(await page.evaluate(() => app().state.plan.format)).toBe("16:9");
  await page.getByRole("button", { name: "Tomas largas: animar varios cortes en un solo video" }).click();
  const ventana = page.locator("#takes-dialog");
  const usar = ventana.getByRole("button", { name: /^Usar la toma con los cortes/, includeHidden: true }).first();
  test.skip(!(await usar.count()), "El ejemplo no propone tomas");
  if (!(await usar.isVisible())) await ventana.locator(".take-more > summary").click();
  await usar.click();
  await ventana.locator('label:has([id^="take-own-mine-"])').click();
  await expect(ventana).toContainText("Sin IA y sin huella");
  await expect(ventana.locator('[id^="take-go-"]')).toHaveCount(0);
  await expect(ventana.locator(".media-own-data")).toContainText("pide");
  const toma = medio("toma.mp4");
  await ventana.locator('[id^="take-own-file-"]').setInputFiles(toma);
  await expect(ventana.locator('[id^="takes-status-"]')).toContainText("cortes exactos", { timeout: 20_000 });
  const modelos = await page.evaluate(() => Object.values(app().state.promptLog).flatMap((e) => e.files || []).map((f) => f.model));
  expect(modelos.some((m) => m.startsWith("subido por ti") && m.endsWith("· toma"))).toBe(true);
});

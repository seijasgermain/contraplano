// Piezas que llegaron de main después de la etapa 3 (PR 59–74): generar dentro del corte, las tomas largas y el
// reproductor aparte. Comprueban que siguen abriendo y mostrando lo suyo, para que el rediseño no las rompa.
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

async function hastaPrompts(page) {
  await page.goto("/");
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

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
  await apisFalsas(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

test("se genera dentro del corte, sin ventana aparte: imagen, video y el prompt para copiar", async ({ page }) => {
  await hastaPrompts(page);
  await page.locator('.cut-row[data-cut-index="1"]').click();
  const corte = page.locator("#cut-screen");
  const genera = corte.locator("#media-dialog");
  await expect(genera).toBeVisible();
  // No es una ventana encima de la página: va dentro de la pantalla del corte, sin modal ni su propia cabecera.
  expect(await genera.evaluate((n) => n.matches(":modal"))).toBe(false);
  await expect(genera.locator(".dialog-head")).toBeHidden();
  await expect(genera).toContainText("Cinematic still for cut 1");
  // Una parte a la vez: en Imagen no está lo del video; la pestaña Video del corte lo trae, con su acción en la barra.
  await expect(genera.locator("#media-video")).toHaveCount(0);
  await expect(corte.locator(".media-bar #media-image-go")).toBeVisible();
  await expect(corte.locator(".media-bar #media-image-go")).toContainText("US$");
  await page.getByRole("tab", { name: "Video" }).click();
  await expect(genera.locator("#media-image")).toHaveCount(0);
  await expect(genera).toContainText("Prompt de video");
  await expect(corte.locator(".media-bar #media-video-go")).toBeVisible();
  // Las secciones plegadas: solo una abierta a la vez.
  await genera.locator("#media-fold-prompt summary").click();
  await expect(genera.locator("#media-video-prompt")).toBeVisible();
  await genera.locator("#media-fold-model summary").click();
  await expect(genera.locator("#media-fold-prompt")).not.toHaveAttribute("open", "");
  await expect(genera.locator("#media-video-model")).toBeVisible();
  // Al pasar a otro corte, la generación pasa con él.
  await page.getByRole("button", { name: "Corte siguiente" }).click();
  await expect(page.locator("#cut-screen-title")).toHaveText("Corte 02");
  await expect(page.locator("#cut-screen #media-dialog")).toBeVisible();
  await expect(page.locator("#cut-screen #media-dialog")).toContainText("Cinematic still for cut 2");
  // En otra zona se cierra (lo que se esté generando sigue).
  await page.evaluate(() => app().setStage("cast"));
  await expect(page.locator("#media-dialog")).toBeHidden();
});

test("tomas largas abre su ventana y el módulo está cargado", async ({ page }) => {
  await hastaPrompts(page);
  expect(await page.evaluate(() => typeof window.tomas?.open)).toBe("function");
  await page.getByRole("button", { name: "Tomas largas: animar varios cortes en un solo video" }).click();
  await expect(page.locator("#takes-dialog")).toBeVisible();
  await expect(page.locator("#takes-dialog h2")).toHaveText("Tomas largas");
});

test("el recorte exacto de MP4 está cargado y rechaza un archivo que no es MP4", async ({ page }) => {
  await page.goto("/");
  const resultado = await page.evaluate(() => {
    try { window.recorteMp4.info(new Uint8Array(64).buffer); return "sin error"; } catch (error) { return error.name; }
  });
  expect(resultado).toBe("TrimError");
});

test("«Ver video» abre el reproductor con este proyecto", async ({ page, context }) => {
  await hastaPrompts(page);
  const id = await page.evaluate(() => app().state.id);
  const [reproductor] = await Promise.all([context.waitForEvent("page"), page.locator("#open-player").click()]);
  await reproductor.waitForLoadState();
  expect(new URL(reproductor.url()).searchParams.get("p")).toBe(id);
  await expect(reproductor.locator("body")).toContainText("Antes de que amanezca");
});

test("un corte con lipsync genera su lipsync en la pestaña Lipsync", async ({ page }) => {
  await hastaPrompts(page);
  await page.evaluate(() => { app().state.plan.cuts[9].lipsync = true; });
  await page.locator('.cut-row[data-cut-index="10"]').click();
  await page.locator("#cut-tab-lipsync").click();
  const corte = page.locator("#cut-screen");
  await expect(corte.locator(".media-bar #media-lip-go")).toBeVisible();
  await expect(corte.locator("#media-image")).toHaveCount(0);
});

// Piezas que llegaron de main después de la etapa 3 (PR 59–74): la ventana del corte, las tomas largas y el
// reproductor aparte. Comprueban que siguen abriendo y mostrando lo suyo, para que el rediseño no las rompa.
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

async function hastaPrompts(page) {
  await page.goto("/");
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#generate-prompts").click();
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

test("la ventana del corte abre con su imagen, su video y el prompt para copiar", async ({ page }) => {
  await hastaPrompts(page);
  await page.locator('.cut-row[data-cut-index="1"]').click();
  await page.getByRole("button", { name: "Generar imagen del corte 01" }).click();
  const ventana = page.locator("#media-dialog");
  await expect(ventana).toBeVisible();
  await expect(ventana.locator("#media-heading")).toContainText("Corte 01");
  await expect(ventana).toContainText("Cinematic still for cut 1");
  await expect(ventana.getByRole("button", { name: /Generar imagen/ }).first()).toBeVisible();
  // Una parte a la vez: en Imagen no está lo del video; la pestaña Video lo trae, con su acción en la barra fija.
  await expect(ventana.locator("#media-video")).toHaveCount(0);
  await expect(ventana.locator(".media-bar #media-image-go")).toBeVisible();
  await ventana.locator("#media-tab-video").click();
  await expect(ventana.locator("#media-image")).toHaveCount(0);
  await expect(ventana).toContainText("Prompt de video");
  await expect(ventana.locator(".media-bar #media-video-go")).toBeVisible();
  // Las secciones plegadas: solo una abierta a la vez.
  await ventana.locator("#media-fold-prompt summary").click();
  await expect(ventana.locator("#media-video-prompt")).toBeVisible();
  await ventana.locator("#media-fold-model summary").click();
  await expect(ventana.locator("#media-fold-prompt")).not.toHaveAttribute("open", "");
  await expect(ventana.locator("#media-video-model")).toBeVisible();
  await ventana.locator("[data-close]").click();
  await expect(ventana).toBeHidden();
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

test("un corte con lipsync abre la ventana en su pestaña Lipsync", async ({ page }) => {
  await hastaPrompts(page);
  await page.evaluate(() => { app().state.plan.cuts[9].lipsync = true; });
  await page.locator('.cut-row[data-cut-index="10"]').click();
  await page.locator("#cut-tab-lipsync").click();
  await page.locator(".cut-bar").getByRole("button", { name: /Lipsync/ }).first().click();
  const ventana = page.locator("#media-dialog");
  await expect(ventana.locator("#media-tab-lip")).toHaveAttribute("aria-selected", "true");
  await expect(ventana.locator(".media-bar #media-lip-go")).toBeVisible();
  await expect(ventana.locator("#media-image")).toHaveCount(0);
});

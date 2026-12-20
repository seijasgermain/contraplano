// Ficha más simple (aprobada el 20-dic-2026): «Crear la ficha con IA» marca solo lo necesario y lo que pide el guion,
// el resto queda plegado a pedido, y cada foto se puede hacer por mi cuenta (prompt, referencias y subir el resultado).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

const png = { name: "otra.png", mimeType: "image/png", buffer: readFileSync(join(import.meta.dirname, "medios", "otra.png")) };
const foto = async (locator, nombre) => { if (process.env.CAPTURAS) await locator.screenshot({ path: join(process.env.CAPTURAS, nombre + "-" + test.info().project.name + ".png") }); };

let llamadas;
test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await page.addInitScript(() => { delete window.showDirectoryPicker; });
  await sinRedExterna(page);
  llamadas = await apisFalsas(page);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
  expect(llamadas.filter((l) => l.ruta.includes("wavespeed") && !l.ruta.endsWith("/balance")), "ninguna generación en WaveSpeed").toEqual([]);
});

test("la ficha marca solo lo necesario y cada foto se puede hacer por mi cuenta", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.contraplano);
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  await expect(page.locator("#cast-view")).toBeVisible();

  const id = await page.evaluate(() => app().state.refs.items.find(item => item.type === "character").id);
  const ficha = page.locator(`.ref-item[data-ref="${id}"]`);
  if (!(await ficha.evaluate(node => node.open))) await ficha.locator(":scope > summary").click();
  await page.locator(`#ref-${id}-face`).setInputFiles(png);
  const panel = page.locator(`[id^="sheet-gen-ref-"][id$="-${id}"]`);
  await panel.locator(":scope > summary").click();

  // Necesarias: cara (base) y el cuerpo de los looks que salen. A pedido, plegadas y sin marcar, las vistas que ningún corte usa.
  const necesarias = panel.locator('fieldset[data-tier="need"]');
  await expect(necesarias).toContainText("Cara de frente");
  await expect(necesarias).toContainText("Cuerpo entero");
  const mas = panel.locator('details[data-tier="more"]');
  await expect(mas).not.toHaveAttribute("open", "");
  const marcadas = await panel.locator('input[id^="sheet-want-"]:checked').count();
  const total = await panel.locator('input[id^="sheet-want-"]').count();
  expect(total).toBeGreaterThanOrEqual(12);
  expect(marcadas).toBeLessThan(total - 6);
  await expect(mas.locator('input[id^="sheet-want-"]:checked')).toHaveCount(0);
  await expect(panel.locator(".sheet-gen-total")).toContainText(marcadas + (marcadas === 1 ? " foto" : " fotos"));
  await foto(panel, "1-ficha-grupos");

  // Por mi cuenta en el cuerpo entero: prompt con el orden de las fotos, la cara como imagen 1, proporción 9:16.
  await necesarias.locator(".sheet-want-row", { hasText: "Cuerpo entero" }).first().getByRole("button", { name: /por mi cuenta/i }).click();
  const propia = panel.locator(".sheet-own");
  await expect(propia.locator(".sheet-own-prompt")).toContainText("Attach the reference images in this order:");
  await expect(propia.locator(".sheet-own-prompt")).toContainText("Image 1: the face of");
  await expect(propia).toContainText("Proporción 9:16");
  await expect(propia.locator(".sheet-own-refs img")).toHaveCount(1);
  await propia.getByRole("button", { name: "Copiar prompt con referencias" }).click();
  await expect(propia.getByRole("button", { name: "Copiado ✓" })).toBeVisible();
  const descarga = page.waitForEvent("download");
  await propia.getByRole("button", { name: "Guardar la foto" }).click();
  expect((await descarga).suggestedFilename()).toMatch(/-ref-1-cara\.(png|jpg)$/);
  await foto(panel, "2-por-mi-cuenta");

  // Subir el resultado: queda para revisar (avisa que no es 9:16) y «Usar» lo pone en la ficha.
  await propia.locator('input[type="file"]').setInputFiles(png);
  await expect(panel.locator(".sheet-own")).toHaveCount(0);
  const tarjeta = panel.locator(".sheet-gen-card").first();
  await expect(tarjeta).toContainText("Hecha por tu cuenta");
  await expect(tarjeta).toContainText("No es 9:16");
  await foto(panel, "3-subida-revisar");
  await tarjeta.getByRole("button", { name: /^Usar/ }).click();
  await expect(panel.locator(".sheet-gen-card").first()).toContainText("En la ficha");
  expect(await page.evaluate((ref) => app().state.refs.items.find(item => item.id === ref).photos.some(photo => photo.role === "body"), id)).toBe(true);

  // Las vistas a pedido se abren y también tienen «Por mi cuenta».
  await mas.locator(":scope > summary").click();
  await expect(mas.getByRole("button", { name: /por mi cuenta/i }).first()).toBeVisible();
});

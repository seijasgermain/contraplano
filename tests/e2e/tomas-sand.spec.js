// Tomas por lote con Sand AI (aprobado el 17-dic-2026 como opción por toma): se envía, se revisa y se descarga.
// Sand AI es falso aquí: nada sale a internet ni gasta. CAPTURAS=carpeta guarda capturas.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { CLAVES, apisFalsas, sinRedExterna } from "./apis-falsas.js";

const foto = async (page, nombre) => { if (process.env.CAPTURAS) await page.locator("#takes-dialog[open]").screenshot({ path: join(process.env.CAPTURAS, nombre + "-" + test.info().project.name + ".png") }); };

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await page.addInitScript(() => { delete window.showDirectoryPicker; });
  await sinRedExterna(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

test("una toma por lote de Sand AI: imagen como guía, se revisa y se baja cortada", async ({ page }) => {
  const llamadas = await apisFalsas(page);
  const sand = { lotes: [], revisiones: 0 };
  await page.route("**/api/keys", (route) => route.fulfill({ json: { ...CLAVES, sand: true } }));
  await page.route("**/api/ai/sand/**", async (route) => {
    const request = route.request();
    const ruta = new URL(request.url()).pathname.replace("/api/ai/sand", "");
    if (ruta === "/v2/batches" && request.method() === "POST") {
      sand.lotes.push({ cuerpo: request.postData() || "", costo: request.headers()["x-contraplano-costo"] });
      return route.fulfill({ status: 202, json: { id: "lote1", status: "running", totalCount: 1, completionWindow: "24h", createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString() } });
    }
    if (ruta === "/v2/batches/lote1") {
      sand.revisiones++;
      return route.fulfill({ json: sand.revisiones < 2
        ? { id: "lote1", status: "running", progress: { total: 1, completed: 0, running: 1, pending: 0, succeeded: 0, failed: 0 } }
        : { id: "lote1", status: "finished", finishReason: "completed", progress: { total: 1, completed: 1, running: 0, pending: 0, succeeded: 1, failed: 0 } } });
    }
    if (ruta === "/v2/batches/lote1/result") {
      const custom = /"custom_id":"([^"]+)"/.exec(sand.lotes[0].cuerpo)[1];
      return route.fulfill({ contentType: "application/jsonl", body: JSON.stringify({ custom_id: custom, task_id: "55", status: "succeeded" }) + "\n" });
    }
    if (ruta === "/media/55") return route.fulfill({ contentType: "video/mp4", body: readFileSync(join(import.meta.dirname, "medios", "toma.mp4")) });
    return route.fulfill({ status: 404, json: { error: { message: "Ruta de Sand no simulada" } } });
  });

  await page.goto("/");
  await page.waitForFunction(() => window.contraplano);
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

  await page.getByRole("button", { name: "Tomas largas: animar varios cortes en un solo video" }).click();
  const ventana = page.locator("#takes-dialog");
  const usar = ventana.getByRole("button", { name: /^Usar la toma con los cortes/, includeHidden: true }).first();
  test.skip(!(await usar.count()), "El ejemplo no propone tomas");
  if (!(await usar.isVisible())) await ventana.locator(".take-more > summary").click();
  await usar.click();
  // La imagen clave del primer corte de la toma (como si se hubiera hecho antes).
  await page.evaluate(async () => {
    const take = app().state.takes.list[0];
    const canvas = Object.assign(document.createElement("canvas"), { width: 160, height: 90 });
    canvas.getContext("2d").fillRect(0, 0, 160, 90);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    await window.tomas.test.keepImage(take.cuts[0], blob);
  });

  await ventana.locator('label:has([id^="take-via-sand-"])').click();
  await expect(ventana).toContainText("no deja fijar el primer cuadro");
  await expect(ventana.locator('[id^="take-go-"]')).toHaveCount(0);
  await ventana.locator('[id^="take-batch-hours-"]').selectOption("24");
  await foto(page, "sand-1-enviar");
  await ventana.locator('[id^="take-batch-"]:not([id*="hours"])').first().click();
  await expect(ventana.locator('[id^="takes-status-"]')).toContainText("Enviada al lote");
  expect(sand.lotes).toHaveLength(1);
  const cuerpo = sand.lotes[0].cuerpo;
  expect(cuerpo).toContain('"reference_image"');
  expect(cuerpo).not.toContain("first_frame");
  expect(cuerpo).toContain('"model":"magi-2"');
  expect(cuerpo).toContain("24h");
  expect(Number(sand.lotes[0].costo)).toBeGreaterThan(0);
  const pendiente = await page.evaluate(() => app().state.takes.list[0].sand);
  expect(pendiente).toMatchObject({ batch: "lote1", hours: 24 });
  await foto(page, "sand-2-enviada");

  // Primera revisión: sigue generándose. Segunda: lista para bajar.
  await ventana.locator('[id^="take-batch-check-"]').click();
  await expect(ventana.locator('[id^="takes-status-"]')).toContainText("generando");
  await ventana.locator('[id^="take-batch-check-"]').click();
  await expect(ventana.locator('[id^="take-batch-get-"]')).toBeVisible();
  await foto(page, "sand-3-lista");
  await ventana.locator('[id^="take-batch-get-"]').click();
  await expect(ventana.locator('[id^="takes-status-"]')).toContainText("cortes exactos", { timeout: 20_000 });
  const fin = await page.evaluate(() => ({ sand: app().state.takes.list[0].sand, gasto: app().state.aiUsage.filter((g) => g.provider === "sand") }));
  expect(fin.sand).toBeUndefined();
  expect(fin.gasto).toHaveLength(1);
  expect(fin.gasto[0].cost).toBeCloseTo(pendiente.cost);
  // Nada fue a WaveSpeed salvo el saldo.
  expect(llamadas.filter((l) => l.ruta.includes("wavespeed") && !l.ruta.endsWith("/balance"))).toEqual([]);
  await foto(page, "sand-4-hecha");
});

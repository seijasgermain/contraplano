// Recorrido completo con el proyecto de ejemplo: historia → propuesta → prompts → marcar usado.
// La "IA" es falsa (tests/e2e/apis-falsas.js), así que no hay gasto.
import { expect, test } from "@playwright/test";
import { apisFalsas, capturasActivas, sinRedExterna } from "./apis-falsas.js";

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
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

test("del ejemplo a los prompts escritos por la IA", async ({ page }) => {
  const llamadas = await apisFalsas(page);
  await hastaPrompts(page);
  const total = await page.evaluate(() => app().state.plan.cuts.length);
  expect(total).toBeGreaterThan(0);
  await expect(page.locator(".filter-chip", { hasText: "Todos" })).toHaveText("Todos " + total);
  // Una sola llamada escribe los prompts. Si a la IA se le olvida la ropa del look, la app pide una segunda
  // solo para corregir la ropa (PR 60): el ejemplo falso no la trae, así que aquí hay dos.
  // El saldo de WaveSpeed (lo pide la pantalla del corte) no es una llamada a la IA.
  const ia = llamadas.filter((llamada) => llamada.ruta.startsWith("/api/ai/") && !llamada.ruta.startsWith("/api/ai/wavespeed/"));
  expect(ia.filter((llamada) => llamada.cuerpo.includes("Escribe los prompts finales")).length).toBe(1);
  expect(ia.filter((llamada) => !llamada.cuerpo.includes("Escribe los prompts finales")).every((llamada) => llamada.cuerpo.includes("Corrige la ropa"))).toBe(true);
  const prompts = await page.evaluate(() => app().state.prompts.map((prompt) => prompt.image));
  expect(prompts[0]).toContain("Cinematic still for cut 1");
});

test("cada corte se puede hacer por fuera: copiar prompt de imagen y de video", async ({ page }) => {
  await apisFalsas(page);
  await hastaPrompts(page);
  const total = await page.evaluate(() => app().state.plan.cuts.length);
  await expect(page.locator(".cut-row")).toHaveCount(total);
  await page.locator('.cut-row[data-cut-index="1"]').click();
  // En la pantalla de cada corte están Copiar y Usado, para imagen y para video.
  for (let n = 1; n <= total; n += 1) {
    const nn = String(n).padStart(2, "0");
    await expect(page.locator("#cut-screen-title")).toHaveText("Corte " + nn);
    await page.getByRole("tab", { name: "Imagen" }).click();
    await expect(page.getByRole("button", { name: "Copiar prompt de imagen del corte " + nn })).toBeVisible();
    await page.getByRole("tab", { name: "Video" }).click();
    await expect(page.getByRole("button", { name: "Copiar prompt de video del corte " + nn })).toBeVisible();
    await expect(page.getByRole("button", { name: "Marcar como usado el prompt de video del corte " + nn })).toBeVisible();
    if (n < total) await page.getByRole("button", { name: "Corte siguiente" }).click();
  }
});

test("marcar un prompt como usado se guarda y sigue tras recargar", async ({ page }) => {
  await apisFalsas(page);
  await hastaPrompts(page);
  await page.locator('.cut-row[data-cut-index="1"]').click();
  await page.getByRole("button", { name: "Marcar como usado el prompt de imagen del corte 01" }).click();
  await expect(page.getByRole("button", { name: "Marcar como usado el prompt de imagen del corte 01" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.cut-row[data-cut-index="1"] .piece-chip').first()).toHaveAttribute("data-status", "used");
  const registro = await page.evaluate(() => app().state.promptLog["1:image"]);
  expect(registro.status).toBe("used");
  expect(registro.usedAt).toBeTruthy();

  // Con imagen y video usados, el corte queda listo y lo dicen el filtro y el paso.
  await page.getByRole("tab", { name: "Video" }).click();
  await page.getByRole("button", { name: "Marcar como usado el prompt de video del corte 01" }).click();
  await expect(page.locator(".filter-chip", { hasText: "Listos" })).toHaveText("Listos 1");
  await expect(page.locator('[data-badge="cortes"]')).toHaveText(/^1\//);

  await page.reload();
  await page.evaluate(() => app().setStage("prompts", true));
  await expect(page.locator(".filter-chip", { hasText: "Listos" })).toHaveText("Listos 1");
});

test("la pantalla del corte: una sección abierta a la vez y volver a la lista", async ({ page }, info) => {
  await apisFalsas(page);
  await hastaPrompts(page);
  await page.locator('.cut-row[data-cut-index="2"]').click();
  await expect(page.locator("#cut-screen-title")).toHaveText("Corte 02");
  const prompt = page.locator("#media-fold-prompt");
  const coincidir = page.locator("#media-fold-matches");
  await prompt.locator("summary").click();
  await expect(prompt).toHaveAttribute("open", "");
  await expect(prompt).toContainText("Cinematic still for cut 2");
  await coincidir.locator("summary").click();
  await expect(coincidir).toHaveAttribute("open", "");
  await expect(prompt).not.toHaveAttribute("open", "");
  if (info.project.name === "telefono") {
    await expect(page.locator(".cortes-list")).toBeHidden();
    await page.getByRole("button", { name: "Volver a la lista de cortes" }).click();
    await expect(page.locator(".cortes-list")).toBeVisible();
    await expect(page.locator("#cut-screen")).toHaveCount(0);
  } else {
    // En pantalla ancha la lista y el corte se ven juntos.
    await expect(page.locator(".cortes-list")).toBeVisible();
  }
});

test("si la IA llega a su límite, la app lo explica y no se queda cargando", async ({ page }) => {
  await apisFalsas(page);
  await page.route("**/api/ai/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: " " + JSON.stringify({ error: { message: "" }, contraplanoStatus: 429 }) }));
  await page.goto("/");
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  await expect(page.locator("#prompts-gen-status")).toContainText("límite de uso");
  await expect(page.locator("#generate-prompts")).toBeEnabled();
});

test("captura de la lista de prompts", async ({ page }) => {
  test.skip(!capturasActivas, "Las capturas se comparan en GitHub");
  await apisFalsas(page);
  await hastaPrompts(page);
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot("prompts.png", { mask: [page.locator("time"), page.locator(".history-list")] });
});

test("Reparto es un paso propio con «Antes de generar»; Cortes solo lo recuerda en una línea", async ({ page }) => {
  await apisFalsas(page);
  await hastaPrompts(page);
  await expect(page.locator("#prompts-view #refs-card")).toHaveCount(0);
  await expect(page.locator(".cast-reminder")).toContainText("Antes de generar");
  await expect(page.locator('[data-badge="reparto"]')).toHaveText(/falta/);
  await page.locator(".cast-reminder").getByRole("button", { name: "Ir al Reparto" }).click();
  await expect(page.locator("#cast-view")).toBeVisible();
  await expect(page.locator("#cast-view #refs-card")).toBeVisible();
  await expect(page.locator("#cast-view #refs-pending")).toBeVisible();
  await expect(page.locator('[data-step="cast"]')).toHaveAttribute("aria-current", "step");
});

test("al aprobar, la propuesta queda plegada en una línea y se puede abrir", async ({ page }) => {
  await apisFalsas(page);
  await page.goto("/");
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await expect(page.locator(".approved-proposal")).toHaveCount(0);
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  const plegada = page.locator(".approved-proposal");
  await expect(plegada).not.toHaveAttribute("open", "");
  await expect(plegada.locator(":scope > summary")).toContainText("12 cortes");
  await expect(page.locator(".cut-list")).toBeHidden();
  await plegada.locator(":scope > summary").click();
  await expect(page.locator(".cut-list")).toBeVisible();
  await page.getByRole("button", { name: "Quitar aprobación" }).click();
  await expect(page.locator(".approved-proposal")).toHaveCount(0);
  await expect(page.locator(".cut-list")).toBeVisible();
});

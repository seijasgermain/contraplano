// Staging en modo simulado (SIMULADO=si): el Worker de verdad responde con ejemplos en lugar de la IA,
// WaveSpeed y ElevenLabs. Se recorre el flujo sin gastar y sin salir a internet.
import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const ADMIN = { nombre: "Belkis", email: "belkis@example.com", clave: "una-clave-larga-1" };

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

async function entrar(page) {
  await page.goto("/");
  const crear = page.getByRole("heading", { name: "Crea tu cuenta de administración" });
  const dialogo = page.locator("dialog[open]");
  if (await crear.isVisible().catch(() => false) || await crear.waitFor({ timeout: 3000 }).then(() => true, () => false)) {
    await dialogo.getByLabel("Nombre").fill(ADMIN.nombre);
    await dialogo.getByLabel("Correo", { exact: true }).fill(ADMIN.email);
    await dialogo.getByLabel(/Contraseña/).fill(ADMIN.clave);
    await page.getByRole("button", { name: "Crear cuenta y entrar" }).click();
  } else {
    await dialogo.getByLabel("Correo", { exact: true }).fill(ADMIN.email);
    await dialogo.getByLabel("Contraseña", { exact: true }).fill(ADMIN.clave);
    await page.getByRole("button", { name: "Entrar" }).click();
  }
  await expect.poll(() => page.evaluate(() => typeof window.contraplano === "object")).toBe(true);
}

test("avisa que es simulado y todos los servicios aparecen disponibles", async ({ page }) => {
  await entrar(page);
  await expect(page.locator("#aviso-simulado")).toContainText("Modo simulado");
  const claves = await page.evaluate(() => fetch("/api/keys", { headers: { "X-Contraplano": "1" } }).then((r) => r.json()));
  expect(claves).toMatchObject({ simulado: true, gemini: true, wavespeed: true, elevenlabs: true });
});

test("del ejemplo a los prompts con la IA simulada, sin gasto", async ({ page }) => {
  await entrar(page);
  await page.evaluate(() => window.contraplano.loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#generate-prompts").click();
  await expect(page.locator(".filter-chip", { hasText: "Todos" })).toBeVisible({ timeout: 15000 });
  const prompts = await page.evaluate(() => window.contraplano.state.prompts.map((p) => p.image));
  expect(prompts.length).toBeGreaterThan(0);
  expect(prompts.every((texto) => texto.includes("simulado"))).toBe(true);
  const gasto = await page.evaluate(() => window.contraplano.state.aiUsage.reduce((suma, g) => suma + (g.cost || 0), 0));
  expect(gasto).toBe(0);
});

test("WaveSpeed y ElevenLabs simulados entregan archivos de muestra", async ({ page }) => {
  await entrar(page);
  const r = await page.evaluate(async () => {
    const h = { "X-Contraplano": "1", "Content-Type": "application/json" };
    const pedir = (ruta, cuerpo) => fetch("/api/ai" + ruta, cuerpo ? { method: "POST", headers: h, body: JSON.stringify(cuerpo) } : { headers: h });
    const trabajo = (await (await pedir("/wavespeed/api/v3/sand-ai/magi-2/image-to-video", { prompt: "x", aspect_ratio: "9:16" })).json()).data.id;
    const resultado = (await (await pedir("/wavespeed/api/v3/predictions/" + trabajo + "/result")).json()).data;
    const video = await (await pedir("/wavespeed/media/" + trabajo + "/0")).blob();
    const imagen = (await (await pedir("/wavespeed/api/v3/google/nano-banana-2.1/text-to-image", { prompt: "x" })).json()).data.id;
    const foto = await (await pedir("/wavespeed/media/" + imagen + "/0")).blob();
    const voz = await (await pedir("/elevenlabs/v1/text-to-speech/SimuladaVozA01", { text: "Hola, esto es una prueba." })).blob();
    const voces = (await (await pedir("/elevenlabs/v2/voices")).json()).voices.length;
    return { estado: resultado.status, video: [video.type, video.size], foto: [foto.type, foto.size], voz: [voz.type, voz.size], voces };
  });
  expect(r.estado).toBe("completed");
  expect(r.video[0]).toBe("video/mp4");
  expect(r.video[1]).toBeGreaterThan(10000);
  expect(r.foto[0]).toBe("image/png");
  expect(r.voz[0]).toBe("audio/wav");
  expect(r.voces).toBe(2);
});

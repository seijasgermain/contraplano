// Staging en modo simulado (SIMULADO=si): el Worker de verdad responde con ejemplos en lugar de la IA,
// WaveSpeed y ElevenLabs. Se recorre el flujo sin gastar y sin salir a internet.
import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const ADMIN = { nombre: "Belkis", email: "belkis@example.com", clave: "una-clave-larga-1" };

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort());
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

// Lector de huella simulado del navegador (Chrome DevTools): responde «sí» como si se pusiera el dedo.
async function huellaSimulada(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: {
    protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true,
  } });
}

// Activa este dispositivo desde Tu cuenta › Este dispositivo.
async function activarDispositivo(page) {
  await page.locator("#cuenta-menu").click();
  await page.locator("#llave-activar").click();
  await page.locator("#llave-confirmar").click();
  await expect(page.locator("#llave-dialog")).toHaveCount(0);
  await expect(page.locator("#llave-mio")).toContainText("Puede gastar hasta el");
  await page.locator("#cuenta-panel").getByRole("button", { name: "Cerrar" }).click();
  await expect(page.locator("#cuenta-menu .llave-candado")).toHaveAttribute("data-estado", "activa");
}

async function entrar(page) {
  await huellaSimulada(page);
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
  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  // El primer gasto en este dispositivo pide activarlo con la huella, y luego sigue solo.
  await expect(page.locator("#llave-dialog")).toContainText("Activa este dispositivo para gastar");
  await page.locator("#llave-confirmar").click();
  // Los prompts se escriben en la nube (Workflow) y la app los trae al revisar el avance (cada 8 s).
  // Recién escritos los prompts se abre el Reparto (paso obligatorio antes de los cortes); de ahí, a Cortes.
  await expect(page.locator("#cast-view")).toBeVisible({ timeout: 40000 });
  await page.evaluate(() => window.contraplano.setStage("prompts", true));
  await expect(page.locator(".filter-chip", { hasText: "Todos" })).toBeVisible({ timeout: 40000 });
  const prompts = await page.evaluate(() => window.contraplano.state.prompts.map((p) => p.image));
  expect(prompts.length).toBeGreaterThan(0);
  expect(prompts.every((texto) => texto.includes("simulado"))).toBe(true);
  const gasto = await page.evaluate(() => window.contraplano.state.aiUsage.reduce((suma, g) => suma + (g.cost || 0), 0));
  expect(gasto).toBe(0);
});

test("WaveSpeed y ElevenLabs simulados entregan archivos de muestra", async ({ page }) => {
  await entrar(page);
  await activarDispositivo(page);
  const r = await page.evaluate(async () => {
    const h = { "X-Contraplano": "1", "Content-Type": "application/json" };
    const pedir = (ruta, cuerpo) => fetch("/api/ai" + ruta, cuerpo ? { method: "POST", headers: h, body: JSON.stringify(cuerpo) } : { headers: h });
    const trabajo = (await (await pedir("/wavespeed/api/v3/sand-ai/magi-2/image-to-video", { prompt: "x", aspect_ratio: "9:16", duration: 5 })).json()).data.id;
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

test("sin activar el dispositivo, la nube no deja gastar", async ({ page }) => {
  await entrar(page);
  const r = await page.evaluate(async () => {
    // Directo a la nube, sin la ventana de la app: responde 403 con el motivo.
    const respuesta = await window.fetch(new Request("/api/ai/gemini/v1beta/models/gemini-3.6-flash:generateContent", { method: "POST", headers: { "X-Contraplano": "1", "Content-Type": "application/json" }, body: "{}" }));
    return [respuesta.status, (await respuesta.json()).error.code];
  });
  expect(r).toEqual([403, "llave-falta"]);
  await expect(page.locator("#cuenta-menu .llave-candado")).toHaveAttribute("data-estado", "falta");
});

test("un gasto de más de US$ 2 pide la huella, que vale 10 minutos", async ({ page }) => {
  await entrar(page);
  await activarDispositivo(page);
  const largo = () => page.evaluate(() => fetch("/api/ai/wavespeed/api/v3/bytedance/seedance-2.5-flash/image-to-video", {
    method: "POST", headers: { "X-Contraplano": "1", "Content-Type": "application/json" }, body: JSON.stringify({ image: "x", prompt: "x", duration: 15, resolution: "720p" }),
  }).then((r) => r.status));
  // La huella de la activación vale 10 minutos: los gastos grandes de ese rato no la vuelven a pedir.
  expect(await largo()).toBe(200);
  expect(await largo()).toBe(200);
  await expect(page.locator("#llave-dialog")).toHaveCount(0);
});

test("Administración › Llaves de gasto: renovar pide la huella y queda en el historial", async ({ page }) => {
  await entrar(page);
  await activarDispositivo(page);
  await page.locator("#cuenta-menu").click();
  await page.getByRole("button", { name: "Administración" }).click();
  await page.locator("#abrir-llaves").click();
  const panel = page.locator("#llaves-panel");
  await expect(panel.locator(".llave-chip").first()).toBeVisible();
  const renovar = panel.getByRole("button", { name: "Renovar 30 días" }).first();
  await renovar.click();
  await expect(panel.locator(".status")).toContainText("Renovada por 30 días");
  // La huella ya se usó: el siguiente cambio la pide de nuevo.
  await panel.getByRole("button", { name: "Renovar 30 días" }).first().click();
  await expect(page.locator("#llave-dialog")).toContainText("Confirma el cambio");
  await page.locator("#llave-confirmar").click();
  await expect(panel.locator(".status")).toContainText("Renovada por 30 días");
  await expect(panel.locator("#llaves-historial")).toContainText("renovó 30 días");
  // Ese cambio usó la huella: el próximo gasto grande la pide, pero directo, sin la ventana de antes.
  const largo = await page.evaluate(() => fetch("/api/ai/wavespeed/api/v3/bytedance/seedance-2.5-flash/image-to-video", {
    method: "POST", headers: { "X-Contraplano": "1", "Content-Type": "application/json" }, body: JSON.stringify({ image: "x", prompt: "x", duration: 15, resolution: "720p" }),
  }).then((r) => r.status));
  expect(largo).toBe(200);
  await expect(page.locator("#llave-dialog")).toHaveCount(0);
});

test("un dispositivo de la administración en espera explica desde cuál aprobarlo, sin botón Aprobar propio", async ({ page }, testInfo) => {
  await entrar(page);
  await activarDispositivo(page);
  const mia = await page.evaluate(() => fetch("/api/auth/estado", { headers: { "X-Contraplano": "1" } }).then((r) => r.json()).then((d) => d.usuario.id));
  // La nube de prueba activa sola a la administración: se finge la lista con este equipo en espera y otro activo.
  await page.route("**/api/admin/llaves", async (route) => {
    const datos = await (await route.fetch()).json();
    const suyas = datos.llaves.filter((l) => l.usuario_id === mia && l.estado === "activa").sort((a, b) => b.creada - a.creada);
    await route.fulfill({ json: { llaves: [{ ...suyas[0], estado: "pendiente" }, { ...suyas[0], id: "otro", nombre: "iPhone · Safari" }] } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#cuenta-menu").click();
  await page.getByRole("button", { name: "Administración" }).click();
  await page.locator("#abrir-llaves").click();
  const panel = page.locator("#llaves-panel");
  const espera = panel.locator('.llave-fila[data-estado="pendiente"]');
  await expect(espera).toContainText("no puede aprobarse a sí mismo");
  await expect(espera).toContainText("iPhone · Safari (belkis@example.com)");
  await expect(espera.getByRole("button", { name: "Aprobar", exact: true })).toHaveCount(0);
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  if (process.env.CAPTURAS) await page.screenshot({ path: testInfo.outputPath("espera.png") });
  await espera.getByRole("button", { name: "Ya está aprobado: usar mi huella" }).click();
  await expect(panel.locator(".status").first()).toContainText("este dispositivo ya está activo");
});

test("Claves de servicios: si la nube no responde lo explica, y Reintentar carga todo", async ({ page }) => {
  await entrar(page);
  const cortar = (route) => route.abort("connectionfailed");
  await page.route(/\/api\/admin\/(claves|higgsfield)$/, cortar);
  await page.locator("#cuenta-menu").click();
  await page.getByRole("button", { name: "Administración" }).click();
  await page.locator("#abrir-claves").click();
  await expect(page.locator("#claves-lista .status")).toContainText("La nube no respondió", { timeout: 10000 });
  await expect(page.locator("#higgsfield .status")).toContainText("La nube no respondió");
  await page.unroute(/\/api\/admin\/(claves|higgsfield)$/, cortar);
  await page.locator("#claves-reintentar").click();
  await expect(page.locator("#claves-lista .clave-fila").first()).toBeVisible();
  await page.locator("#higgs-reintentar").click();
  await expect(page.locator("#higgs-conectar")).toBeVisible();
});

test("Administración › Claves de servicios: registrar una clave y borrarla, con huella", async ({ page }) => {
  await entrar(page);
  await activarDispositivo(page);
  await page.locator("#cuenta-menu").click();
  await page.getByRole("button", { name: "Administración" }).click();
  await page.locator("#abrir-claves").click();
  const panel = page.locator("#claves-panel");
  const gemini = panel.locator('.clave-fila[data-servicio="gemini"]');
  await gemini.getByRole("button", { name: /Registrar clave|Cambiar clave/ }).click();
  await gemini.getByLabel("Clave nueva de Gemini").fill("AIzaSimulada-clave-1234");
  await gemini.getByRole("button", { name: "Probar y guardar" }).click();
  await expect(panel.locator(".status").first()).toContainText("Ya se usa");
  await expect(panel.locator('.clave-fila[data-servicio="gemini"]')).toContainText("…1234");
  await expect(panel.locator('.clave-fila[data-servicio="gemini"]')).toContainText("Funciona");
  await panel.locator('.clave-fila[data-servicio="gemini"]').getByRole("button", { name: "Borrar" }).click();
  await expect(page.locator("#llave-dialog")).toContainText("Confirma el cambio");
  await page.locator("#llave-confirmar").click();
  await expect(panel.locator('.clave-fila[data-servicio="gemini"]')).toContainText("Sin clave");
});

test("Higgsfield: conectar con huella, ver créditos, revisar modelos y desconectar", async ({ page }) => {
  await entrar(page);
  await activarDispositivo(page);
  await page.locator("#cuenta-menu").click();
  await page.getByRole("button", { name: "Administración" }).click();
  await page.locator("#abrir-claves").click();
  await page.locator("#higgs-conectar").click();
  // Va a Higgsfield (simulado) y vuelve con la tarjeta abierta y la dirección limpia.
  const tarjeta = page.locator("#higgsfield");
  await expect(tarjeta).toContainText("Higgsfield quedó conectado.");
  await expect(tarjeta).toContainText(/1.200 créditos disponibles · plan Simulado/);
  expect(new URL(page.url()).search).toBe("");
  await page.locator("#higgs-revisar").click();
  await tarjeta.getByText("Video · 2 modelos").click();
  await expect(tarjeta.getByRole("row", { name: /Video de ejemplo/ })).toContainText("SíHasta 10No");
  expect(await tarjeta.evaluate((t) => t.scrollWidth <= t.clientWidth), "la tabla no se sale de la tarjeta").toBe(true);
  if (process.env.CAPTURAS) {
    await tarjeta.scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.CAPTURAS + "/higgsfield-telefono.png" });
    await page.setViewportSize({ width: 1366, height: 900 });
    await tarjeta.scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.CAPTURAS + "/higgsfield-escritorio.png" });
  }
  const descarga = page.waitForEvent("download");
  await page.locator("#higgs-descargar").click();
  expect((await descarga).suggestedFilename()).toBe("higgsfield-modelos.json");
  await page.locator("#higgs-desconectar").click();
  await page.locator("#llave-confirmar").click();
  await expect(page.locator("#higgs-conectar")).toBeVisible();
});

test("analizar un video con la IA simulada trae el análisis completo y queda para la biblioteca", async ({ page }) => {
  await entrar(page);
  const tarjeta = page.locator("#reference-card");
  if (await tarjeta.getAttribute("data-folded") === "true") await tarjeta.locator(":scope > .card-heading").click();
  await page.locator("#reference-url").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await page.locator("#analyze").click();
  const llave = page.locator("#llave-dialog");
  if (await llave.waitFor({ timeout: 3000 }).then(() => true, () => false)) await page.locator("#llave-confirmar").click();
  await expect(page.locator("#reference-status")).toContainText("Análisis listo", { timeout: 15000 });
  const referencia = await page.evaluate(() => window.contraplano.state.reference);
  expect(referencia.data.scenes.length).toBeGreaterThan(0);
  expect(referencia.data.suggestion.genre).toBe("Terror");
  expect(referencia.lib.id).toMatch(/^[0-9a-f]{16}$/);
  await expect(page.getByRole("checkbox", { name: /Escenas y arco/ })).toBeChecked();
});

test("buscar videoclips por BPM: 3 tarjetas que dicen en qué se parecen, escucharlas, y 2 más plegadas", async ({ page }) => {
  await entrar(page);
  await page.locator('label:has(input[name="project-kind"][value="music"])').click();
  // El BPM se escribe en la tarjeta de la canción (plegada): se pone como al escribirlo.
  await page.locator("#music-bpm").evaluate((input) => { input.value = "140"; input.dispatchEvent(new Event("change", { bubbles: true })); });
  const tarjeta = page.locator("#reference-card");
  if (await tarjeta.getAttribute("data-folded") === "true") await tarjeta.locator(":scope > .card-heading").click();
  // Cómo se siente tu canción: elegido a mano (sin analizar), bailable y desafiante.
  await page.locator("#song-feel details").evaluate((d) => { d.open = true; });
  await page.locator('#song-feel label:has(input[name="feel-rhythm"][value="Bailable"])').click();
  await page.locator('#song-feel label:has(input[name="feel-voice"][value="Desafiante"])').click();
  await expect(page.locator("#song-feel summary")).toContainText("Bailable · Desafiante");
  await expect(page.locator("#song-feel summary")).toContainText("Elegido por ti");
  await page.locator("#find-music-references").click();
  const llave = page.locator("#llave-dialog");
  if (await llave.waitFor({ timeout: 3000 }).then(() => true, () => false)) await page.locator("#llave-confirmar").click();
  await expect(page.locator("#music-reference-status")).toContainText("5 referencias cumplen", { timeout: 15000 });
  const visibles = page.locator("#music-suggestions > .reference-card");
  await expect(visibles).toHaveCount(3);
  await expect(page.locator("#music-suggestions .more-references > summary")).toHaveText("Ver 2 más");
  await expect(visibles.first()).toContainText("respecto a tu canción");
  await expect(visibles.first()).toContainText("Inferido por la IA");
  await expect(page.locator("#music-suggestions")).not.toContainText("%");
  // Primero las que se sienten como tu canción; cada tarjeta dice en qué se parece y en qué no.
  await expect(visibles.first()).toContainText("Se parece en: tempo · sensación bailable");
  await expect(page.locator("#music-suggestions")).toContainText("No se parece en: sensación");
  // «Escuchar estas 3»: Gemini (simulado) las oye y la marca cambia.
  await expect(page.locator("#listen-references")).toHaveText(/Escuchar estas 3/);
  await expect(page.locator("#music-suggestions .listen-references")).toContainText("Costo estimado");
  await page.locator("#listen-references").click();
  await expect(page.locator("#music-reference-status")).toContainText("Oído por Gemini", { timeout: 15000 });
  await expect(page.locator("#listen-references")).toHaveCount(0);
  const oidas = await page.evaluate(() => window.contraplano.state.music.recommendations.slice(0, 3).map(r => r.heard));
  expect(oidas).toEqual([true, true, true]);
  await expect(visibles.first()).toContainText("Oído por Gemini");
  await visibles.first().getByRole("button", { name: "Usar como referencia" }).click();
  await expect(page.locator("#reference-url")).toHaveValue(/youtube\.com\/watch\?v=sim/);
  // El desglose: trae el BPM de la tarjeta, cuenta beats, dice si canta y resume el estilo de dirección.
  await expect(page.locator("#reference-bpm")).not.toHaveValue("");
  await page.locator("#analyze").click();
  await expect(page.locator("#reference-status")).toContainText("Análisis listo", { timeout: 15000 });
  const datos = await page.evaluate(() => window.contraplano.state.reference.data);
  expect(datos.songBpm).toBeGreaterThan(130);
  expect(datos.cuts[1]).toMatchObject({ sings: "sí", section: "verso", angle: "normal" });
  await page.locator("#reference-preview").evaluate((d) => { d.open = true; });
  await expect(page.locator("#reference-output .cut .badge", { hasText: "CANTA" }).first()).toBeVisible();
  await page.locator("#reference-output .style-box > summary").click();
  await expect(page.locator("#reference-output .style-box")).toContainText("Canta en cuadro");
  await expect(page.locator("#reference-output .style-box")).toContainText("en beats");
  await page.locator("#reference-output .cut").nth(1).locator("summary").click();
  await expect(page.locator("#reference-output .cut").nth(1)).toContainText("beats");
});

test("adaptar la composición de la referencia a tu canción y seguirla en el guion", async ({ page }) => {
  await entrar(page);
  await page.locator('label:has(input[name="project-kind"][value="music"])').click();
  // Canción ya analizada (sin subir audio): 24 s con verso y coro, a 120 BPM.
  await page.evaluate(() => {
    const music = window.contraplano.state.music;
    music.song = { name: "mi-cancion.wav", duration: 24, size: 1000, signature: "abc" };
    music.vocal = { name: "mi-voz.wav", duration: 24, size: 1000, signature: "def" };
    music.bpm = 120;
    music.analysis = { description: "Pop", bpm: 120, sections: [{ start: 0, end: 12, name: "Verso", type: "verso", energy: "media", vocals: true }, { start: 12, end: 24, name: "Coro", type: "coro", energy: "alta", vocals: true }] };
  });
  const tarjeta = page.locator("#reference-card");
  if (await tarjeta.getAttribute("data-folded") === "true") await tarjeta.locator(":scope > .card-heading").click();
  await page.locator("#reference-url").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await page.locator("#reference-options").evaluate((d) => { d.open = true; });
  await page.locator("#reference-bpm").fill("120");
  await page.locator("#analyze").click();
  const llave = page.locator("#llave-dialog");
  if (await llave.waitFor({ timeout: 3000 }).then(() => true, () => false)) await page.locator("#llave-confirmar").click();
  await expect(page.locator("#reference-status")).toContainText("Análisis listo", { timeout: 15000 });
  await page.locator("#composition-box").evaluate((d) => { d.open = true; });
  await page.getByRole("button", { name: "Adaptar a tu canción" }).click();
  await expect(page.locator("#composition-status")).toContainText("Listo");
  const composicion = await page.evaluate(() => window.contraplano.state.music.composition);
  // Cada sección suma exacto: 12 s y 12 s.
  for (const chapter of [0, 1]) {
    const cortes = composicion.cuts.filter((c) => c.chapter === chapter);
    expect(Math.round(cortes.reduce((suma, c) => suma + c.duration, 0) * 10) / 10).toBe(12);
  }
  expect(composicion.cuts.find((c) => c.chapter === 1).sectionType).toBe("coro");
  await expect(page.locator("#composition-follow")).toBeChecked();
  // El guion sigue la composición: mismos cortes y duraciones.
  await page.locator('input[name="style-visual"][value="Realista cinematográfico"]').evaluate((input) => input.click());
  await page.locator("#propose").evaluate((button) => button.click());
  if (await llave.waitFor({ timeout: 3000 }).then(() => true, () => false)) await page.locator("#llave-confirmar").click();
  await expect(page.getByRole("button", { name: "Aprobar propuesta" })).toBeVisible({ timeout: 15000 });
  const plan = await page.evaluate(() => window.contraplano.state.plan);
  expect(plan.cuts.map((c) => c.duration)).toEqual(composicion.cuts.map((c) => c.duration));
  expect(plan.cuts.map((c) => c.shot)).toEqual(composicion.cuts.map((c) => c.shot));
  expect(plan.cuts.map((c) => c.lipsync)).toEqual(composicion.cuts.map((c) => c.sings === "sí"));
});

// Biblioteca de análisis de video: cada análisis se guarda solo en Drive (Drive simulado en memoria),
// el mismo video no se paga dos veces, se elige qué tomar y se puede hacer por fuera pegando el resultado.
import { expect, test } from "@playwright/test";
import { apisFalsas, promptsFalsos, sinRedExterna } from "./apis-falsas.js";

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

const VIDEO = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

const analisis = () => ({
  pattern: "Planos largos y un susto rápido",
  suggestion: { title: "Corto de terror en la casa", kind: "narrative", genre: "Terror", format: "16:9" },
  cuts: [0, 10, 30, 31, 32].map((start, i) => ({ start, duration: [10, 20, 1, 1, 8][i], shot: "Plano general", camera: "Fija", action: "Camina por el pasillo", cast: "Persona", wardrobe: "", location: "Pasillo", speed: "normal" })),
  scenes: [{ start: 0, end: 30, title: "Casa en calma", location: "Sala" }],
  arc: [{ start: 30, beat: "Clímax", note: "El susto" }],
  palette: [{ start: 0, end: 40, colors: ["#1b2433", "#c9a46a"], light: "Noche azul" }],
  sound: [{ start: 2, end: 4, kind: "diálogo", who: "Voz 1", text: "¿Hola?" }],
  devices: [{ name: "Plano fijo largo antes del susto", how: "20 s sin cortar", start: 10 }],
});

// Drive en memoria: carpetas, archivos con appProperties, subidas multipart, lectura y papelera.
async function driveEnMemoria(page, { lento = 0 } = {}) {
  const archivos = new Map();
  let siguiente = 1;
  await page.route("**/api/drive/token", (route) => route.fulfill({ json: { access_token: "tok", expires_in: 3600 } }));
  await page.route("https://www.googleapis.com/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const metodo = request.method();
    const id = url.pathname.match(/\/files\/([^/?]+)/)?.[1];
    if (url.pathname === "/drive/v3/files" && metodo === "GET") {
      const q = url.searchParams.get("q") || "";
      const padre = q.match(/'([^']+)' in parents/)?.[1];
      const clave = q.match(/key='([^']+)' and value(?:='([^']*)'|!='')/);
      const nombre = q.match(/name='([^']+)'/)?.[1];
      const files = [...archivos.values()].filter((f) => !f.trashed && (!padre || f.parents?.includes(padre)) && (!nombre || f.name === nombre) &&
        (!clave || (clave[2] !== undefined ? f.appProperties?.[clave[1]] === clave[2] : Boolean(f.appProperties?.[clave[1]]))) &&
        (!q.includes("google-apps.folder") || f.mimeType === "application/vnd.google-apps.folder"));
      return route.fulfill({ json: { files: files.map(({ contenido, ...f }) => f) } });
    }
    if (url.pathname === "/drive/v3/files" && metodo === "POST") {
      const meta = JSON.parse(request.postData() || "{}");
      const nuevo = { id: "d" + siguiente++, ...meta };
      archivos.set(nuevo.id, nuevo);
      return route.fulfill({ json: { id: nuevo.id } });
    }
    if (url.pathname.startsWith("/upload/drive/v3/files")) {
      if (lento) await new Promise((listo) => setTimeout(listo, lento));
      const cuerpo = request.postData() || "";
      const partes = cuerpo.split(/--[^\r\n]+\r\n/).filter((p) => p.includes("Content-Type"));
      const meta = JSON.parse(partes[0].split("\r\n\r\n")[1].trim());
      const contenido = partes[1].split("\r\n\r\n").slice(1).join("\r\n\r\n").replace(/\r\n--[^\r\n]+--\s*$/, "");
      const destino = id ? archivos.get(id) : { id: "d" + siguiente++ };
      Object.assign(destino, meta, { contenido, version: String(siguiente), modifiedTime: new Date().toISOString() });
      archivos.set(destino.id, destino);
      return route.fulfill({ json: { id: destino.id, version: destino.version, modifiedTime: destino.modifiedTime } });
    }
    if (id && metodo === "GET" && url.searchParams.get("alt") === "media") return route.fulfill({ body: archivos.get(id)?.contenido || "" });
    if (id && metodo === "PATCH") {
      Object.assign(archivos.get(id) || {}, JSON.parse(request.postData() || "{}"));
      return route.fulfill({ json: {} });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return archivos;
}

const fichasGuardadas = (archivos) => [...archivos.values()].filter((f) => !f.trashed && f.appProperties?.contraplanoAnalysis === "1").map((f) => JSON.parse(f.contenido));

async function abrirReferencia(page) {
  await page.goto("/");
  const cabeza = page.locator("#reference-card > .card-heading");
  if (await page.locator("#reference-card").getAttribute("data-folded") === "true") await cabeza.click();
  await expect(page.locator("#reference-url")).toBeVisible();
}

test("un análisis se guarda solo en la biblioteca y el mismo video no se paga dos veces", async ({ page }) => {
  const llamadas = await apisFalsas(page, {
    drive: { configured: true, connected: true },
    ia: (proveedor, cuerpo) => cuerpo.includes("Analiza el montaje") ? analisis() : promptsFalsos(cuerpo),
  });
  const archivos = await driveEnMemoria(page);
  await abrirReferencia(page);
  await page.locator("#reference-url").fill(VIDEO);
  await page.locator("#analyze").click();
  await expect(page.locator("#reference-status")).toContainText("guardado en tu biblioteca", { timeout: 15000 });
  const [ficha] = fichasGuardadas(archivos);
  expect(ficha).toMatchObject({ kind: "narrative", genre: "Terror", origin: "app", source: { key: "yt:dQw4w9WgXcQ" } });
  expect(ficha.data.devices[0].name).toBe("Plano fijo largo antes del susto");
  expect([...archivos.values()].some((f) => f.appProperties?.contraplanoAnalysisMd === ficha.id && f.contenido.includes("## Ritmo (medido por la app)"))).toBe(true);
  await expect(page.locator(".reference-lib-line")).toContainText("Guardado en tu biblioteca");
  await expect(page.locator(".reference-lib-line")).toContainText("Terror (sugerido por la IA)");

  // Qué tomar: quitar escenas y arco. Lo inferido deja de ir al guion.
  await page.getByRole("checkbox", { name: /Escenas y arco/ }).uncheck();
  expect(await page.evaluate(() => app().state.reference.use.parts)).toEqual(["ritmo", "recursos"]);

  // El mismo video otra vez: se ofrece el guardado y no se llama a la IA.
  const antes = llamadas.filter((l) => l.ruta.startsWith("/api/ai/")).length;
  await page.locator("#reference-url").fill("https://youtu.be/dQw4w9WgXcQ");
  await page.locator("#analyze").click();
  await expect(page.locator("#reference-known")).toContainText("Ya analizaste este video");
  await page.getByRole("button", { name: "Usar el guardado" }).click();
  await expect(page.locator("#reference-status")).toContainText("No costó nada");
  expect(llamadas.filter((l) => l.ruta.startsWith("/api/ai/")).length).toBe(antes);
  expect(fichasGuardadas(archivos)).toHaveLength(1);
});

test("la biblioteca separa narrativos y musicales, cambia el género y se hace por fuera", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  const archivos = await driveEnMemoria(page);
  await page.goto("/");
  await page.evaluate(() => app().openVidLib());
  const ventana = page.locator("#vidlib-dialog");
  await expect(ventana.getByRole("heading", { name: "Biblioteca de análisis" })).toBeVisible();
  await expect(ventana.getByRole("button", { name: "Análisis" })).toHaveAttribute("aria-pressed", "true");

  // Por fuera: copiar el prompt y pegar la respuesta (con texto alrededor, como responde Gemini).
  await ventana.getByRole("button", { name: "Hacerlo por fuera" }).click();
  await expect(ventana.getByRole("button", { name: "1 · Copiar prompt" })).toBeVisible();
  const pegado = analisis();
  pegado.suggestion = { title: "Videoclip pop de ejemplo", kind: "music", genre: "Pop", format: "9:16" };
  pegado.palette = [];
  await ventana.getByLabel("Respuesta de Gemini").fill("Aquí tienes:\n```json\n" + JSON.stringify(pegado) + "\n```");
  await expect(ventana.locator(".vidlib-reading")).toContainText("Leído: 5 cortes, 1 escenas, 1 líneas de sonido.");
  await expect(ventana.locator(".vidlib-reading")).toContainText("Sin paleta: queda vacío");
  await ventana.getByRole("button", { name: "Guardar en la biblioteca" }).click();
  await expect(ventana.locator("#vidlib-status")).toContainText("Guardado en tu biblioteca");
  expect(fichasGuardadas(archivos)[0]).toMatchObject({ kind: "music", genre: "Pop", origin: "fuera", title: "Videoclip pop de ejemplo" });

  // Ficha: cambiar el género y guardar.
  await ventana.getByLabel("Género").selectOption("Rock");
  await ventana.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(ventana.locator("#vidlib-status")).toContainText("Cambios guardados en tu Drive");
  expect(fichasGuardadas(archivos)[0].genre).toBe("Rock");

  // Lista: está en Musicales, no en Narrativos.
  await ventana.getByRole("button", { name: "Volver" }).click();
  await ventana.getByRole("button", { name: /^Narrativos · 0/ }).click();
  await expect(ventana.locator(".vidlib-item")).toHaveCount(0);
  await ventana.getByRole("button", { name: /^Musicales · 1/ }).click();
  await expect(ventana.locator(".vidlib-item")).toContainText("Rock");
});

test("mientras el análisis se guarda en Drive se puede seguir escribiendo la historia", async ({ page }) => {
  await apisFalsas(page, {
    drive: { configured: true, connected: true },
    ia: (proveedor, cuerpo) => cuerpo.includes("Analiza el montaje") ? analisis() : promptsFalsos(cuerpo),
  });
  await driveEnMemoria(page, { lento: 4000 });
  await abrirReferencia(page);
  await page.locator("#reference-url").fill(VIDEO);
  await page.locator("#analyze").click();
  await expect(page.locator("#reference-status")).toContainText("Guardándolo en tu biblioteca");
  // Antes, la app quedaba ocupada mientras subía a Drive y el cuadro de la historia se desactivaba (se cerraba el teclado).
  await expect(page.locator("#story")).toBeEnabled({ timeout: 500 });
  const historia = page.locator("#story-card");
  if (await historia.getAttribute("data-folded") === "true") await historia.locator(":scope > .card-heading").click();
  await page.locator("#story").click();
  await page.keyboard.type("Una casa en silencio y una puerta que se abre sola", { delay: 40 });
  await expect(page.locator("#story")).toBeFocused();
  await expect(page.locator("#story")).toHaveValue("Una casa en silencio y una puerta que se abre sola");
  await expect(page.locator("#reference-status")).toContainText("guardado en tu biblioteca", { timeout: 15000 });
});

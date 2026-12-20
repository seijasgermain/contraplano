// Ver el proyecto desde cualquier dispositivo (pedido de Belkis, 20-dic-2026, diseño aprobado): al abrir se trae lo
// último de Drive, sin proyecto se abre el último de Drive, el video del corte se ve aunque se hizo en otro equipo y
// «Subir lo que falta» lleva a Drive lo que quedó solo en este dispositivo. Drive simulado; nada sale a internet.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

// CAPTURAS=carpeta guarda cómo se ve (para mostrarlo), sin compararlo.
const foto = async (locator, nombre) => { if (process.env.CAPTURAS) await locator.screenshot({ path: join(process.env.CAPTURAS, nombre + "-" + test.info().project.name + ".png") }); };

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await page.addInitScript(() => { delete window.showDirectoryPicker; });
  await sinRedExterna(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

const ID = "ccccccccccccccc1";
const plan = {
  title: "Genesis", summary: "S", visual: "V", duration: 60, format: "9:16", revision: 0,
  chapters: [{ title: "Día 1", story: "Luz" }],
  cuts: [
    { chapter: 0, shot: "Plano general", camera: "Fija", action: "Amanece", duration: 30 },
    { chapter: 0, shot: "Primer plano", camera: "Fija", action: "Mira", duration: 30 },
  ],
  cast: [], locations: [],
};
const base = { version: 1, id: ID, name: "Genesis 1", url: "", story: "Una historia", referenceDraft: "", duration: 60, format: "9:16", revision: 0, plan };
const T0 = "2026-12-20T10:00:00.000Z";
const T1 = "2026-12-20T11:00:00.000Z";

// Drive simulado: guarda archivos en memoria y entiende las búsquedas que usa la app.
async function driveFalso(page, archivos = []) {
  const subidas = [];
  let n = 0;
  const coincide = (archivo, q) => {
    for (const [, clave, valor] of q.matchAll(/key='([^']+)' and value='([^']*)'/g)) if (archivo.appProperties?.[clave] !== valor) return false;
    const nombre = q.match(/(?:^|\s)name='([^']*)'/);
    if (nombre && archivo.name !== nombre[1]) return false;
    const padre = q.match(/'([^']+)' in parents/);
    if (padre && !(archivo.parents || []).includes(padre[1])) return false;
    if (q.includes("mimeType=") && !archivo.carpeta) return false;
    return true;
  };
  await page.route("**/api/drive/token", (route) => route.fulfill({ json: { access_token: "tok", expires_in: 3600 } }));
  await page.route("https://www.googleapis.com/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const metodo = request.method();
    if (url.pathname === "/drive/v3/files" && metodo === "GET") {
      const q = url.searchParams.get("q") || "";
      return route.fulfill({ json: { files: archivos.filter((archivo) => !archivo.papelera && coincide(archivo, q)) } });
    }
    if (url.pathname === "/drive/v3/files" && metodo === "POST") {
      const datos = JSON.parse(request.postData() || "{}");
      const carpeta = { id: "carpeta" + ++n, carpeta: true, ...datos };
      archivos.push(carpeta);
      return route.fulfill({ json: { id: carpeta.id } });
    }
    const uno = url.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (uno) {
      const archivo = archivos.find((item) => item.id === uno[1]);
      if (!archivo) return route.fulfill({ status: 404, json: {} });
      if (metodo === "PATCH") return route.fulfill({ json: { id: archivo.id } });
      if (url.searchParams.get("alt") === "media") return route.fulfill({ body: archivo.cuerpo, contentType: archivo.mimeType || "application/json" });
      return route.fulfill({ json: { id: archivo.id, size: archivo.size || "0", version: archivo.version } });
    }
    if (url.pathname.startsWith("/upload/drive/v3/files")) {
      // La segunda parte de la subida reanudable: llegan los bytes.
      if (metodo === "PUT") {
        const archivo = archivos.find((item) => item.id === url.searchParams.get("upload_id"));
        archivo.size = String(request.postDataBuffer()?.length || 0);
        return route.fulfill({ json: { id: archivo.id } });
      }
      if (url.searchParams.get("uploadType") === "resumable") {
        const datos = JSON.parse(request.postData() || "{}");
        const archivo = { id: "s" + ++n, ...datos };
        archivos.push(archivo);
        subidas.push(archivo);
        return route.fulfill({ json: {}, headers: { Location: "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=" + archivo.id, "Access-Control-Expose-Headers": "Location" } });
      }
      subidas.push({ texto: request.postData() || "" });
      return route.fulfill({ json: { id: "t" + ++n, version: "9", modifiedTime: T1 } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return { subidas, archivos };
}

const semilla = (page, proyecto, sync) => page.addInitScript(([p, s]) => {
  if (sessionStorage.getItem("sembrado")) return;
  sessionStorage.setItem("sembrado", "1");
  localStorage.setItem("contraplano:project:" + p.id, JSON.stringify(p));
  localStorage.setItem("contraplano:active", p.id);
  if (s) localStorage.setItem("contraplano:drive:sync", JSON.stringify({ [p.id]: s }));
}, [proyecto, sync]);

const proyectoJson = (proyecto, version) => ({
  id: "pj", name: "proyecto.json", version, modifiedTime: T1, parents: ["carpeta-genesis"], mimeType: "application/json",
  appProperties: { contraplanoApp: "1", contraplanoId: ID, title: proyecto.name, estado: "activo" }, cuerpo: JSON.stringify(proyecto),
});

test("al abrir se trae lo último que se guardó en Drive desde otro dispositivo", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  await semilla(page, { ...base, updated: T0 }, { version: "3", updated: T0, folderId: "carpeta-genesis" });
  await driveFalso(page, [proyectoJson({ ...base, name: "Genesis 1 (desde el teléfono)", updated: T1 }, "4")]);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => window.contraplano?.state?.name), { timeout: 15000 }).toBe("Genesis 1 (desde el teléfono)");
  await expect(page.locator("#toast")).toContainText("Se cargó lo último de Google Drive");
  expect(await page.evaluate((id) => JSON.parse(localStorage.getItem("contraplano:project:" + id)).name, ID)).toBe("Genesis 1 (desde el teléfono)");
});

test("si aquí hay cambios sin subir, no se pisan con lo de Drive", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  // Aquí se cambió después de lo último sincronizado (T0): sale el aviso de conflicto, no se carga solo.
  await semilla(page, { ...base, name: "Cambio del Mac", updated: "2026-12-20T10:30:00.000Z" }, { version: "3", updated: T0, folderId: "carpeta-genesis" });
  await driveFalso(page, [proyectoJson({ ...base, name: "Cambio del teléfono", updated: T1 }, "4")]);
  await page.goto("/");
  await expect(page.locator("#drive-conflict-dialog")).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(() => window.contraplano.state.name)).toBe("Cambio del Mac");
});

test("un dispositivo sin proyecto abre el último proyecto de Drive", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  await driveFalso(page, [proyectoJson({ ...base, updated: T1 }, "4")]);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => window.contraplano?.state?.id), { timeout: 15000 }).toBe(ID);
  await expect(page.locator("#toast")).toContainText("el último proyecto de tu Google Drive");
});

test("el video del corte hecho en otro dispositivo se ve en la ventana del corte", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  const video = readFileSync(join(import.meta.dirname, "medios", "lip.mp4"));
  await driveFalso(page, [{ id: "vid1", name: "corte-01.mp4", mimeType: "video/mp4", cuerpo: video, appProperties: { contraplanoMedia: "animation:1" } }]);
  await page.goto("/");
  await page.waitForFunction(() => window.contraplano);
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  await expect(page.locator("#cast-view")).toBeVisible();
  // El registro dice que el video del corte 1 se hizo (en otro dispositivo) y está en Drive.
  await page.evaluate((at) => {
    const log = window.contraplano.state.promptLog;
    log["1:animation"] = { ...(log["1:animation"] || {}), status: "used", files: [{ file: "corte-01.mp4", where: "Google Drive", model: "Kling", at, drive: "vid1", dur: 2 }] };
    window.contraplano.setStage("prompts", true);
  }, T0);
  await page.locator('.cut-row[data-cut-index="1"]').click();
  const corte = page.locator("#cut-screen");
  await corte.getByRole("tab", { name: "Video", exact: true }).click();
  await expect(corte.locator("#media-video video.media-result")).toBeVisible({ timeout: 15000 });
  await expect(corte.locator("#media-video .media-caption")).toContainText("corte-01.mp4");
  await foto(corte, "video-desde-drive");
});

test("«Subir lo que falta» sube lo que quedó solo en este dispositivo y anota lo que ya estaba", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  const proyecto = {
    ...base, updated: T0,
    promptLog: {
      "1:image": { status: "used", files: [{ file: "corte-01.png", where: "este navegador", model: "Nano Banana", at: T0 }] },
      "2:image": { status: "used", files: [{ file: "corte-02.png", where: "Descargas", model: "Nano Banana", at: T0 }] },
      "2:animation": { status: "used", files: [{ file: "corte-02.mp4", where: "Descargas", model: "Kling", at: T0 }] },
    },
  };
  await semilla(page, proyecto, { version: "4", updated: T0, folderId: "carpeta-genesis" });
  const { subidas } = await driveFalso(page, [
    proyectoJson(proyecto, "4"),
    { id: "ya", name: "corte-02.mp4", mimeType: "video/mp4", cuerpo: "x", appProperties: { contraplanoId: ID, contraplanoMedia: "animation:2" } },
  ]);
  await page.goto("/");
  await page.waitForFunction(() => window.contraplano);
  // La imagen del corte 1 está guardada en este navegador (como al generarla aquí sin Drive).
  await page.evaluate(async ([id, at]) => {
    const db = await new Promise((resolve, reject) => { const r = indexedDB.open("contraplano-audio", 1); r.onupgradeneeded = () => r.result.createObjectStore("clips"); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    const blob = new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], { type: "image/png" });
    await new Promise((resolve) => { const tx = db.transaction("clips", "readwrite"); tx.objectStore("clips").put({ blob, file: "corte-01.png", at, seen: Date.now() }, "gen:" + id + ":1"); tx.oncomplete = resolve; });
    db.close();
  }, [ID, T0]);
  await page.locator("#open-menu").click();
  await page.locator("#open-projects").click();
  await expect(page.locator("#drive-missing-note")).toHaveText("Falta subir a Drive desde este dispositivo: 2 archivos.", { timeout: 15000 });
  await expect(page.locator("#drive-project-list .project-drive-mark")).toHaveText("2 archivos sin subir a Drive");
  await foto(page.locator("#projects-dialog"), "subir-lo-que-falta");
  await page.locator("#upload-drafts").click();
  await expect(page.locator("#project-file-status")).toContainText("1 archivo subido a Google Drive", { timeout: 15000 });
  await expect(page.locator("#project-file-status")).toContainText("No encontré en este dispositivo corte-02.png");
  await foto(page.locator("#projects-dialog"), "subido");
  const subida = subidas.find((item) => item.name === "corte-01.png");
  expect(subida?.appProperties).toEqual({ contraplanoId: ID, contraplanoMedia: "image:1" });
  const log = await page.evaluate(() => window.contraplano.state.promptLog);
  expect(log["1:image"].files[0].drive).toBe(subida.id);
  expect(log["2:animation"].files[0].drive).toBe("ya");
  expect(log["2:image"].files[0].drive).toBeUndefined();
});

// Orden en Drive (pedido de Belkis, 19-dic-2026): Contraplano › Proyectos › «Título» con Imágenes, Videos y Audio.
// Drive simulado con carpetas de verdad (parents): se comprueba que nada se borra ni se copia, solo cambia de carpeta.
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

const CARPETA = "application/vnd.google-apps.folder";
const ID = "bbbbbbbbbbbbbbb1";
const proyecto = { version: 1, id: ID, name: "A las 8 no contesto", url: "", story: "Una historia", referenceDraft: "", duration: 60, format: "9:16", updated: "2026-12-10T10:00:00.000Z" };

function driveFalso(page, inicial = []) {
  const archivos = new Map(inicial.map((f) => [f.id, { appProperties: {}, ...f }]));
  const registro = { archivos, papelera: [], creadas: 0 };
  const cumple = (f, q) => {
    if (f.trashed) return false;
    for (const [, padre] of q.matchAll(/'([^']+)' in parents/g)) if (!(f.parents || []).includes(padre)) return false;
    if (q.includes("mimeType='" + CARPETA + "'") && f.mimeType !== CARPETA) return false;
    for (const [, k, v] of q.matchAll(/key='([^']+)' and value='([^']*)'/g)) if (f.appProperties?.[k] !== v) return false;
    for (const [, k] of q.matchAll(/key='([^']+)' and value!=''/g)) if (!f.appProperties?.[k]) return false;
    const nombre = q.match(/name='([^']+)'/);
    if (nombre && f.name !== nombre[1]) return false;
    return true;
  };
  page.route("**/api/drive/token", (route) => route.fulfill({ json: { access_token: "tok", expires_in: 3600 } }));
  page.route("https://www.googleapis.com/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const metodo = request.method();
    if (url.pathname === "/drive/v3/files" && metodo === "GET") {
      const q = url.searchParams.get("q") || "";
      return route.fulfill({ json: { files: [...archivos.values()].filter((f) => cumple(f, q)) } });
    }
    if (url.pathname === "/drive/v3/files" && metodo === "POST") {
      const cuerpo = JSON.parse(request.postData() || "{}");
      const id = "nueva" + ++registro.creadas;
      archivos.set(id, { id, name: cuerpo.name, mimeType: cuerpo.mimeType, parents: cuerpo.parents || ["mi-unidad"], appProperties: cuerpo.appProperties || {} });
      return route.fulfill({ json: { id } });
    }
    const uno = url.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (uno && metodo === "GET") return route.fulfill({ json: archivos.get(uno[1]) || {} });
    if (uno && metodo === "PATCH") {
      const f = archivos.get(uno[1]);
      const cuerpo = JSON.parse(request.postData() || "{}");
      if (cuerpo.trashed) registro.papelera.push(uno[1]);
      if (cuerpo.name) f.name = cuerpo.name;
      if (cuerpo.appProperties) f.appProperties = { ...f.appProperties, ...cuerpo.appProperties };
      const quitar = url.searchParams.get("removeParents");
      const poner = url.searchParams.get("addParents");
      if (poner) f.parents = [...(f.parents || []).filter((p) => p !== quitar), poner];
      return route.fulfill({ json: { id: f.id, parents: f.parents, name: f.name } });
    }
    const subida = url.pathname.match(/^\/upload\/drive\/v3\/files\/?([^/]*)$/);
    if (subida) {
      const cuerpo = request.postData() || "";
      const meta = JSON.parse(cuerpo.split("\r\n\r\n")[1]?.split("\r\n--")[0] || "{}");
      const id = subida[1] || "sub" + archivos.size;
      const antes = archivos.get(id) || { id, parents: meta.parents, appProperties: {} };
      archivos.set(id, { ...antes, name: meta.name || antes.name, appProperties: { ...antes.appProperties, ...meta.appProperties }, version: String(Number(antes.version || 0) + 1) });
      return route.fulfill({ json: { id, version: archivos.get(id).version, modifiedTime: "2026-12-20T10:00:00Z" } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return registro;
}

const enCarpeta = (registro, id) => [...registro.archivos.values()].filter((f) => f.parents?.includes(id)).map((f) => f.name).sort();

test("Ordenar en Drive lleva la carpeta vieja a Proyectos y mete cada archivo en su carpeta sin borrar nada", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  const media = (id, name, mimeType, contraplanoMedia) => ({ id, name, mimeType, size: "1000", parents: ["vieja"], appProperties: { contraplanoId: ID, contraplanoMedia } });
  const registro = driveFalso(page, [
    { id: "raiz", name: "Contraplano", mimeType: CARPETA, parents: ["mi-unidad"], appProperties: { contraplanoRoot: "1" } },
    { id: "vieja", name: "a-las-8-no-contesto-bbbbbbbb", mimeType: CARPETA, parents: ["raiz"], appProperties: { contraplanoId: ID } },
    { id: "pj", name: "proyecto.json", parents: ["vieja"], version: "1", modifiedTime: "2026-12-12T10:00:00Z", appProperties: { contraplanoApp: "1", contraplanoId: ID, title: proyecto.name, kind: "narrative" } },
    { id: "gm", name: "guion.md", parents: ["vieja"], appProperties: {} },
    { id: "can", name: "cancion.mp3", mimeType: "audio/mpeg", parents: ["vieja"], appProperties: { contraplanoAudio: "song", contraplanoId: ID } },
    media("i1", "corte-01-imagen.png", "image/png", "image:1"),
    media("i2", "corte-02-imagen.png", "image/png", "image:2"),
    media("v1", "corte-01-video.mp4", "video/mp4", "animation:1"),
    media("a2", "corte-02-voz.wav", "audio/wav", "audio:2"),
  ]);
  await page.route("**/drive/v3/files/pj?alt=media", (route) => route.fulfill({ json: proyecto }));
  await page.goto("/");
  await page.getByRole("button", { name: "Menú" }).click();
  await page.locator("#open-projects").click();
  await expect(page.locator("#drive-project-list")).toContainText("A las 8 no contesto");
  await page.getByRole("button", { name: "Opciones de A las 8 no contesto" }).click();
  await page.locator("#project-action-order").click();
  const dialogo = page.locator("#drive-order-dialog");
  await expect(dialogo.locator("#drive-order-what")).toContainText("pasa a Contraplano › Proyectos › «A las 8 no contesto»");
  await expect(dialogo.locator("#drive-order-what")).toContainText("2 imágenes");
  await expect(dialogo.locator("#drive-order-what")).toContainText("1 video");
  await expect(dialogo.locator("#drive-order-what")).toContainText("2 audios");
  await page.locator("#drive-order-go").click();
  await expect(dialogo.locator("#drive-order-result")).toContainText("Listo: 5 archivos quedaron en su carpeta");

  const proyectos = [...registro.archivos.values()].find((f) => f.appProperties.contraplanoProjects === "1");
  expect(proyectos.parents).toEqual(["raiz"]);
  const vieja = registro.archivos.get("vieja");
  expect(vieja.name).toBe("A las 8 no contesto");
  expect(vieja.parents).toEqual([proyectos.id]);
  expect(vieja.appProperties.contraplanoOrden).toBe("1");
  expect(enCarpeta(registro, "vieja")).toEqual(["Audio", "Imágenes", "Videos", "guion.md", "proyecto.json"]);
  const sub = (nombre) => [...registro.archivos.values()].find((f) => f.name === nombre && f.parents[0] === "vieja").id;
  expect(enCarpeta(registro, sub("Imágenes"))).toEqual(["corte-01-imagen.png", "corte-02-imagen.png"]);
  expect(enCarpeta(registro, sub("Videos"))).toEqual(["corte-01-video.mp4"]);
  expect(enCarpeta(registro, sub("Audio"))).toEqual(["cancion.mp3", "corte-02-voz.wav"]);
  expect(registro.papelera).toEqual([]);

  // Otra vez: ya no hay nada que mover.
  await page.locator("#drive-order-close").click();
  await page.getByRole("button", { name: "Opciones de A las 8 no contesto" }).click();
  await page.locator("#project-action-order").click();
  await expect(dialogo.locator("#drive-order-what")).toContainText("Ya está ordenado");
});

test("un proyecto nuevo se guarda en Proyectos con su título y la carpeta se renombra al cambiarlo", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  const registro = driveFalso(page, []);
  await page.goto("/");
  await page.getByPlaceholder("Proyecto sin título").fill("Primer nombre");
  await expect(page.locator("#drive-status")).toContainText("Guardado en Drive", { timeout: 15000 });
  const carpetaDe = () => [...registro.archivos.values()].find((f) => f.mimeType === CARPETA && f.appProperties.contraplanoOrden === "1");
  const proyectos = [...registro.archivos.values()].find((f) => f.appProperties.contraplanoProjects === "1");
  expect(carpetaDe().parents).toEqual([proyectos.id]);
  expect(carpetaDe().name).toBe("Primer nombre");
  await page.getByPlaceholder("Proyecto sin título").fill("Segundo nombre");
  await expect.poll(() => carpetaDe().name, { timeout: 15000 }).toBe("Segundo nombre");
  expect(registro.papelera).toEqual([]);
});

// Archivar o desechar un proyecto (pedido de Belkis, 15-dic-2026): ⋯ en Abrir proyecto, «Archivados» plegado,
// Desechar con confirmación y Drive aparte (la carpeta de Drive va a la papelera solo si se marca la casilla).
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

const proyecto = (id, name, extra = {}) => ({ version: 1, id, name, url: "", story: "Una historia", referenceDraft: "", duration: 60, format: "9:16", updated: "2026-12-10T10:00:00.000Z", ...extra });
const ID1 = "aaaaaaaaaaaaaaa1";
const ID2 = "aaaaaaaaaaaaaaa2";

async function sembrar(page, proyectos) {
  await page.addInitScript((lista) => {
    if (sessionStorage.getItem("sembrado")) return;
    sessionStorage.setItem("sembrado", "1");
    for (const p of lista) localStorage.setItem("contraplano:project:" + p.id, JSON.stringify(p));
  }, proyectos);
}

const borrador = (page, id) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "null"), "contraplano:project:" + id);

async function abrirProyectos(page) {
  await page.getByRole("button", { name: "Menú" }).click();
  await page.locator("#open-projects").click();
  await expect(page.locator("#projects-dialog")).toBeVisible();
}

test("archivar un borrador lo pasa a Archivados y Deshacer lo devuelve", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: false, connected: false } });
  await sembrar(page, [proyecto(ID1, "Spot viejo"), proyecto(ID2, "Ensayo luces")]);
  await page.goto("/");
  await abrirProyectos(page);
  await page.locator("#browser-projects summary").click();
  const lista = page.locator("#browser-project-list");
  await expect(lista).toContainText("Spot viejo");
  await page.getByRole("button", { name: "Opciones de Spot viejo" }).click();
  await page.locator("#project-action-archive").click();
  await expect(page.locator("#archived-title")).toHaveText("Archivados · 1");
  await expect(lista).not.toContainText("Spot viejo");
  expect((await borrador(page, ID1)).estado).toBe("archivado");
  expect((await borrador(page, ID1)).story).toBe("Una historia");
  await page.locator("#toast").getByRole("button", { name: "Deshacer" }).click();
  await expect(lista).toContainText("Spot viejo");
  await expect(page.locator("#archived-projects")).toBeHidden();
  expect((await borrador(page, ID1)).estado).toBe("activo");

  // Recuperar desde Archivados.
  await page.getByRole("button", { name: "Opciones de Spot viejo" }).click();
  await page.locator("#project-action-archive").click();
  await page.locator("#archived-projects summary").click();
  await page.locator("#archived-project-list").getByRole("button", { name: "Opciones de Spot viejo" }).click();
  await expect(page.locator("#project-action-archive")).toBeHidden();
  await page.locator("#project-action-restore").click();
  await expect(lista).toContainText("Spot viejo");
  expect((await borrador(page, ID1)).estado).toBe("activo");
});

test("elegir varios y archivarlos juntos", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: false, connected: false } });
  await sembrar(page, [proyecto(ID1, "Spot viejo"), proyecto(ID2, "Ensayo luces")]);
  await page.goto("/");
  await abrirProyectos(page);
  await page.locator("#browser-projects summary").click();
  await page.locator("#projects-pick").click();
  await page.locator("#browser-project-list").getByText("Spot viejo").click();
  await page.locator("#browser-project-list").getByText("Ensayo luces").click();
  await expect(page.locator("#projects-pick-count")).toHaveText("2 elegidos");
  await page.locator("#projects-pick-archive").click();
  await expect(page.locator("#archived-title")).toHaveText("Archivados · 2");
  await expect(page.locator("#browser-projects")).toBeHidden();
});

test("desechar el proyecto abierto lo quita del navegador y Deshacer lo trae de vuelta", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: false, connected: false } });
  await page.goto("/");
  await page.getByPlaceholder("Proyecto sin título").fill("Mi barrio");
  const id = await page.evaluate(() => window.app().state.id);
  await expect.poll(() => borrador(page, id)).not.toBeNull();
  await page.getByRole("button", { name: "Menú" }).click();
  await page.locator("#project-state-menu").click();
  await expect(page.locator("#project-actions-heading")).toHaveText("Mi barrio");
  await expect(page.locator("#project-action-open")).toBeHidden();
  await page.locator("#project-action-discard").click();
  const dialogo = page.locator("#discard-dialog");
  await expect(dialogo).toContainText("¿Desechar «Mi barrio»?");
  await expect(dialogo).toContainText("No está en Drive ni en tu carpeta");
  await expect(page.locator("#discard-drive-row")).toBeHidden();
  await page.locator("#discard-confirm").click();
  await expect(dialogo).toBeHidden();
  await expect(page.locator("#toast")).toContainText("«Mi barrio» desechado.");
  expect(await borrador(page, id)).toBeNull();
  await expect(page.getByPlaceholder("Proyecto sin título")).toHaveValue("");
  await page.locator("#toast").getByRole("button", { name: "Deshacer" }).click();
  await expect(page.getByPlaceholder("Proyecto sin título")).toHaveValue("Mi barrio");
  expect((await borrador(page, id)).estado).toBe("activo");
});

function driveFalso(page, proyectos) {
  const registro = { subidas: [], papelera: [] };
  const archivos = new Map(proyectos.map((p, i) => [p.id, { file: { id: "pj" + i, name: "proyecto.json", parents: ["carpeta" + i], version: "1", modifiedTime: "2026-12-12T10:00:00Z", appProperties: { contraplanoApp: "1", contraplanoId: p.id, title: p.name, kind: "narrative" } }, contenido: p }]));
  const porArchivo = (id) => [...archivos.values()].find((a) => a.file.id === id);
  page.route("**/api/drive/token", (route) => route.fulfill({ json: { access_token: "tok", expires_in: 3600 } }));
  page.route("https://www.googleapis.com/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const metodo = request.method();
    if (url.pathname === "/drive/v3/files" && metodo === "GET") {
      const q = url.searchParams.get("q") || "";
      const enCarpeta = q.match(/'(carpeta\d+)' in parents/);
      const deId = q.match(/key='contraplanoId' and value='([0-9a-f]+)'/);
      let lista = [...archivos.values()].map((a) => a.file);
      if (enCarpeta) lista = lista.filter((f) => f.parents[0] === enCarpeta[1]).concat([{ id: "img1", name: "corte-01.png", size: "1000", mimeType: "image/png", appProperties: {} }]);
      else if (deId) lista = lista.filter((f) => f.appProperties.contraplanoId === deId[1]);
      else if (!q.includes("proyecto.json")) lista = [];
      return route.fulfill({ json: { files: lista } });
    }
    const uno = url.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (uno && metodo === "GET" && url.searchParams.get("alt") === "media") return route.fulfill({ json: porArchivo(uno[1]).contenido });
    if (uno && metodo === "GET") return route.fulfill({ json: { name: "Carpeta " + uno[1], version: "1" } });
    if (uno && metodo === "PATCH") {
      registro.papelera.push({ id: uno[1], cuerpo: JSON.parse(request.postData() || "{}") });
      return route.fulfill({ json: { id: uno[1] } });
    }
    const subida = url.pathname.match(/^\/upload\/drive\/v3\/files\/([^/]+)$/);
    if (subida) {
      const cuerpo = request.postData() || "";
      registro.subidas.push(cuerpo);
      const destino = porArchivo(subida[1]);
      const json = cuerpo.split("\r\n\r\n")[2]?.split("\r\n--")[0];
      destino.contenido = JSON.parse(json);
      destino.file = { ...destino.file, version: String(Number(destino.file.version) + 1), appProperties: { ...destino.file.appProperties, ...JSON.parse(cuerpo.split("\r\n\r\n")[1].split("\r\n--")[0]).appProperties } };
      return route.fulfill({ json: { id: subida[1], version: destino.file.version, modifiedTime: "2026-12-15T10:00:00Z" } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return registro;
}

test("desechar desde Drive marca el proyecto y solo manda la carpeta a la papelera si se elige", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  const registro = driveFalso(page, [proyecto(ID1, "En Drive uno"), proyecto(ID2, "En Drive dos")]);
  await page.goto("/");
  await abrirProyectos(page);
  const lista = page.locator("#drive-project-list");
  await expect(lista).toContainText("En Drive uno");

  // Sin la casilla: Drive se marca «desechado», nada va a la papelera.
  await page.getByRole("button", { name: "Opciones de En Drive uno" }).click();
  await expect(page.locator("#project-action-free")).toBeVisible();
  await page.locator("#project-action-discard").click();
  await expect(page.locator("#discard-dialog")).toContainText("Queda en Drive: carpeta «Carpeta carpeta0» · 2 archivos");
  await expect(page.locator("#discard-drive")).not.toBeChecked();
  await page.locator("#discard-confirm").click();
  await expect(lista).not.toContainText("En Drive uno");
  expect(registro.subidas.some((c) => c.includes('"estado":"desechado"') && c.includes(ID1))).toBe(true);
  expect(registro.papelera.filter((p) => p.cuerpo.trashed === true)).toEqual([]);

  // Con la casilla: la carpeta va a la papelera de Drive.
  await page.getByRole("button", { name: "Opciones de En Drive dos" }).click();
  await page.locator("#project-action-discard").click();
  await page.locator("#discard-drive").check();
  await page.locator("#discard-confirm").click();
  await expect(lista).not.toContainText("En Drive dos");
  expect(registro.papelera).toContainEqual({ id: "carpeta1", cuerpo: { trashed: true } });
  await expect(page.locator("#toast")).toContainText("papelera");
});

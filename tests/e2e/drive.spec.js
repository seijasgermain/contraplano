// Guardado en Google Drive con la conexión guardada en la nube (Drive simulado): la cola sube el proyecto
// unos segundos después del cambio y muestra el estado arriba.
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

async function driveFalso(page, { subidaFalla = false } = {}) {
  const subidas = [];
  await page.route("**/api/drive/token", (route) => route.fulfill({ json: { access_token: "tok", expires_in: 3600 } }));
  await page.route("https://www.googleapis.com/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.headers().authorization !== "Bearer tok") return route.fulfill({ status: 401, json: {} });
    if (url.pathname === "/drive/v3/files" && request.method() === "GET") return route.fulfill({ json: { files: [] } });
    if (url.pathname === "/drive/v3/files" && request.method() === "POST") return route.fulfill({ json: { id: "carpeta" } });
    if (url.pathname.startsWith("/upload/drive/v3/files")) {
      if (subidaFalla) return route.fulfill({ status: 500, json: { error: { message: "Drive caído" } } });
      subidas.push(request.postData() || "");
      return route.fulfill({ json: { id: "f" + subidas.length, version: String(subidas.length), modifiedTime: "2026-12-14T12:00:00Z" } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return subidas;
}

test("un cambio se guarda solo en Drive y lo dice arriba", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  const subidas = await driveFalso(page);
  await page.goto("/");
  await page.getByPlaceholder("Proyecto sin título").fill("Guardado en la nube");
  await expect(page.locator("#drive-status")).toContainText("Guardado en Drive", { timeout: 15000 });
  const proyecto = subidas.find((cuerpo) => cuerpo.includes('"name":"proyecto.json"'));
  expect(proyecto).toContain("Guardado en la nube");
});

test("si Drive falla, lo avisa y el cambio queda para el próximo intento", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: true, connected: true } });
  await driveFalso(page, { subidaFalla: true });
  await page.goto("/");
  await page.getByPlaceholder("Proyecto sin título").fill("No sube");
  await expect(page.locator("#drive-status")).toHaveText("No se pudo guardar en Drive", { timeout: 15000 });
  await expect(page.locator("#drive-status")).toHaveAttribute("title", /Drive caído/);
});

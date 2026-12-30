// Collages de referencias (aprobado el 29-dic-2026): una imagen con varias vistas, la app la recorta y cada vista se
// aprueba con «Usar». WaveSpeed es falso: devuelve un collage dibujado aquí, con las separaciones corridas a propósito.
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

const foto = async (locator, nombre) => { if (!process.env.CAPTURAS) return; await locator.page().addStyleTag({ content: "header, nav { visibility: hidden !important }" }); await locator.screenshot({ path: join(process.env.CAPTURAS, nombre + "-" + test.info().project.name + ".png") }); };

test.use({ deviceScaleFactor: 2 });

// Figuras de colores sobre fondo gris; cada vista tiene un color distinto para saber cuál se recortó.
const dibujar = (page, columnas) => page.evaluate(async (cols) => {
  const c = document.createElement("canvas");
  c.width = 1376; c.height = 768;
  const g = c.getContext("2d");
  g.fillStyle = "#d9dbe0"; g.fillRect(0, 0, c.width, c.height);
  for (const [desde, hasta, color] of cols) {
    const x = desde * c.width + 24, w = (hasta - desde) * c.width - 48;
    g.fillStyle = "#c99a7c"; g.beginPath(); g.ellipse(x + w / 2, 110, Math.min(w / 3, 60), 74, 0, 0, 7); g.fill();
    g.fillStyle = color; g.fillRect(x, 200, w, 520);
  }
  const url = c.toDataURL("image/png");
  return url.slice(url.indexOf(",") + 1);
}, columnas);

const PERSONAJE = [[0, 0.44, "#3060c0"], [0.44, 0.63, "#c03030"], [0.63, 0.81, "#30a030"], [0.81, 1, "#a030a0"]];

let llamadas, imagen, pedidos;
test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  pedidos = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await page.addInitScript(() => { delete window.showDirectoryPicker; });
  await sinRedExterna(page);
  llamadas = await apisFalsas(page);
  await page.route("**/api/ai/wavespeed/**", async (route) => {
    const request = route.request();
    const ruta = new URL(request.url()).pathname;
    if (ruta.endsWith("/balance")) return route.fulfill({ json: { data: { balance: 10 } } });
    if (ruta.endsWith("/media/upload/binary")) return route.fulfill({ json: { data: { download_url: "https://ejemplo.test/ref.jpg" } } });
    if (request.method() === "POST") {
      pedidos.push({ ruta, cuerpo: request.postDataJSON() });
      return route.fulfill({ json: { data: { id: "collage1", status: "created" } } });
    }
    if (/\/(file|output|media)/.test(ruta)) return route.fulfill({ contentType: "image/png", body: Buffer.from(imagen, "base64") });
    return route.fulfill({ json: { data: { id: "collage1", status: "completed", outputs: ["https://ejemplo.test/collage.png"] } } });
  });
  await page.goto("/");
  await page.waitForFunction(() => window.contraplano);
  await page.evaluate(() => app().loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  await expect(page.locator('.budget-row[data-task="referencias"]')).toHaveCount(1);
  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  await expect(page.locator("#cast-view")).toBeVisible();
});
test.afterEach(async ({}, testInfo) => { expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]); });

const abrir = async (page) => {
  const id = await page.evaluate(() => app().state.refs.items.find((item) => item.type === "character").id);
  await page.evaluate((ref) => { const item = app().state.refs.items.find((x) => x.id === ref); item.description = "mensajera de 24 años, cabello corto"; item.looks[0].wardrobe = "casaca azul y pantalón negro"; }, id);
  const ficha = page.locator(`.ref-item[data-ref="${id}"]`);
  if (!(await ficha.evaluate((node) => node.open))) await ficha.locator(":scope > summary").click();
  return { id, ficha, panel: page.locator(`[id^="collage-ref-"][id$="-${id}"]`) };
};

test("personaje: un collage, líneas en la separación real y solo entra lo aprobado", async ({ page }) => {
  imagen = await dibujar(page, PERSONAJE);
  const { id, panel } = await abrir(page);
  await panel.locator(":scope > summary").click();
  await expect(panel).toContainText("1 imagen con 4 vistas");
  await panel.getByRole("button", { name: /^Crear collage/ }).click();
  await expect(panel.locator(".collage-view")).toHaveCount(4, { timeout: 20000 });
  expect(pedidos).toHaveLength(1);
  expect(pedidos[0].cuerpo).toMatchObject({ aspect_ratio: "16:9", resolution: "4k" });
  expect(pedidos[0].cuerpo.prompt).toContain("casaca azul");
  // La plantilla corta al 42 %; la separación real está al 44 %.
  const primera = panel.locator('.collage-line[data-eje="x"]').first();
  expect(Math.abs(Number(await primera.getAttribute("aria-valuenow")) - 44)).toBeLessThan(1);
  await expect(panel.locator(".collage-line[data-dudosa]")).toHaveCount(0);
  await foto(panel, "1-collage-personaje");

  const fotos = () => page.evaluate((ref) => app().state.refs.items.find((x) => x.id === ref).photos.map((p) => p.role), id);
  expect(await fotos()).toEqual([]);
  await panel.getByRole("button", { name: "Usar Cara de frente" }).click();
  await expect.poll(fotos).toEqual(["face"]);
  await expect(panel.locator(".collage-view").first()).toContainText("En la ficha");
  // Con la cara en la ficha, una vista sola se puede rehacer; omitir no la guarda.
  await expect(panel.getByRole("button", { name: /^Rehacer solo Perfil/ })).toBeVisible();
  await panel.getByRole("button", { name: "Omitir Espalda" }).click();
  await panel.getByRole("button", { name: "Usar Perfil" }).click();
  await expect.poll(fotos).toEqual(["face", "angle-profile"]);
  expect(await page.evaluate(() => app().state.aiUsage.filter((u) => u.purpose.startsWith("Collage de")).length)).toBe(1);

  // Mover la línea con el teclado cambia el recorte.
  const antes = Number(await primera.getAttribute("aria-valuenow"));
  await primera.focus();
  await page.keyboard.press("ArrowLeft");
  expect(Number(await primera.getAttribute("aria-valuenow"))).toBeLessThan(antes);
});

test("vestuarios: el look entra como ropa en maniquí y el collage también se hace por mi cuenta", async ({ page }) => {
  const { id } = await abrir(page);
  await page.evaluate((ref) => {
    const s = app().state;
    const item = s.refs.items.find((x) => x.id === ref);
    item.looks.push({ id: "b", name: "Gala", wardrobe: "vestido rojo largo" });
    // La mitad de los cortes con cada look.
    s.refs.rev = s.plan.revision;
    s.plan.cuts.forEach((cut, i) => { s.refs.cuts[cut.index] = { chars: [{ id: ref, look: i % 2 ? "b" : "a" }], location: "", objects: [] }; });
    app().setStage("prompts"); app().setStage("cast");
  }, id);
  imagen = await dibujar(page, [[0, 0.52, "#3060c0"], [0.52, 1, "#c03030"]]);
  const panel = page.locator('[id^="collage-looks-"].collage');
  await panel.locator(":scope > summary").click();
  await expect(panel).toContainText("2 de 2");
  await expect(panel).toContainText("cuesta menos crearlas");
  await panel.getByRole("button", { name: "Por mi cuenta" }).click();
  await expect(panel.locator(".sheet-own-prompt")).toContainText("2. vestido rojo largo.");
  await expect(panel.locator(".sheet-own-prompt")).toContainText("headless mannequin");
  await foto(panel, "2-vestuarios-por-mi-cuenta");
  await panel.locator('.sheet-own input[type="file"]').setInputFiles({ name: "looks.png", mimeType: "image/png", buffer: Buffer.from(imagen, "base64") });
  await expect(panel.locator(".collage-view")).toHaveCount(2);
  await foto(panel, "3-vestuarios-recorte");
  await panel.locator(".collage-view").nth(1).getByRole("button", { name: /^Usar/ }).click();
  await expect(panel.locator(".collage-view").nth(1)).toContainText("En la ficha");
  const guardada = await page.evaluate((ref) => app().state.refs.items.find((x) => x.id === ref).photos.map(({ role, look, maniqui }) => ({ role, look, maniqui })), id);
  expect(guardada).toEqual([{ role: "body", look: "b", maniqui: true }]);
  expect(pedidos, "por mi cuenta no llama a WaveSpeed").toEqual([]);
  expect(llamadas.length).toBeGreaterThan(0);
});

test("escenario: cuadrícula de cuatro vistas en 2K", async ({ page }) => {
  const lugar = await page.evaluate(() => {
    const s = app().state;
    let item = s.refs.items.find((x) => x.type === "location");
    if (!item) { item = { id: "E9", type: "location", name: "Azotea", description: "", looks: [], photos: [] }; s.refs.items.push(item); }
    item.description = "azotea con tanques de agua";
    app().setStage("prompts"); app().setStage("cast");
    return item.id;
  });
  const ficha = page.locator(`.ref-item[data-ref="${lugar}"]`);
  await ficha.locator(":scope > summary").click();
  const panel = ficha.locator(".collage");
  await panel.locator(":scope > summary").click();
  imagen = await dibujar(page, PERSONAJE);
  await panel.getByRole("button", { name: /^Crear collage/ }).click();
  await expect(panel.locator(".collage-view")).toHaveCount(4, { timeout: 20000 });
  expect(pedidos[0].cuerpo).toMatchObject({ resolution: "2k" });
  // Esa imagen no es una cuadrícula: la app lo dice en vez de cortar a ciegas.
  await expect(panel.locator(".collage-line[data-dudosa]")).not.toHaveCount(0);
  await expect(panel).toContainText("Revisa las líneas amarillas");
  await foto(panel, "4-collage-escenario");
});

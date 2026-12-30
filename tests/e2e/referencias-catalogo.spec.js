// Referencias por BPM por el camino real cuando la búsqueda web no sirve: Deezer trae canciones solo con tempo,
// Gemini dice cómo se siente cada una (respuesta realista: minúsculas, palabras fuera de la lista, canciones que
// no conoce, ids que no pidió) y solo se recomiendan las que traen algo para comparar con tu canción.
import { expect, test } from "@playwright/test";
import { apisFalsas, promptsFalsos, sinRedExterna } from "./apis-falsas.js";

const DEEZER = [
  { id: 101, title: "La Bilirrubina", artist: "Juan Luis Guerra", bpm: 136 },
  { id: 102, title: "Limbo", artist: "Daddy Yankee", bpm: 137.5 },
  { id: 103, title: "Canción Desconocida", artist: "Artista Rara", bpm: 135 },
];

// Lo que contestaría Gemini de verdad: no todo limpio.
const DESCRIPCIONES = { songs: [
  { id: "101", genre: "merengue", videoType: "Interpretación", rhythm: ["bailable", "Enérgica"], voice: ["Alegre"] },
  { id: "102", genre: "Reguetón", videoType: "", rhythm: ["Energetic"], voice: [] },
  { id: "999", genre: "Pop", videoType: "Narrativo", rhythm: ["Bailable"], voice: ["Alegre"] },
] };

// Canciones cuya búsqueda en YouTube responde «cuota agotada» (403 quotaExceeded), y búsquedas hechas.
let sinCuota = new Set();
let busquedas = [];

test.beforeEach(async ({ page }, testInfo) => {
  sinCuota = new Set();
  busquedas = [];
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
  testInfo.pedidos = [];
  await apisFalsas(page, { ia: (_p, cuerpo) => {
    testInfo.pedidos.push(cuerpo);
    // La búsqueda web vuelve vacía (y sin haber buscado): pasa a Deezer, como cuando Gemini no encuentra páginas de BPM.
    if (cuerpo.includes("Busca en Google canciones famosas")) return { songs: [] };
    if (cuerpo.includes("Estas son canciones reales y conocidas")) return DESCRIPCIONES;
    return promptsFalsos(cuerpo);
  } });
  await page.route(/\/api\/ai\/(deezer|youtube)\//, (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("/search/track")) return route.fulfill({ json: { data: DEEZER.map((song) => ({ id: song.id, rank: 900000 - song.id })) } });
    const track = url.pathname.match(/\/track\/(\d+)/);
    if (track) {
      const song = DEEZER.find((item) => String(item.id) === track[1]);
      return route.fulfill({ json: { id: song.id, title: song.title, artist: { name: song.artist }, bpm: song.bpm, release_date: "2010-01-01", link: "https://www.deezer.com/track/" + song.id } });
    }
    if (url.pathname.includes("/chart/")) return route.fulfill({ json: { data: [] } });
    if (url.pathname.endsWith("/search")) {
      busquedas.push(url.searchParams.get("q"));
      if ([...sinCuota].some((artist) => url.searchParams.get("q").startsWith(artist))) {
        return route.fulfill({ status: 403, json: { error: { code: 403, errors: [{ reason: "quotaExceeded" }], status: "PERMISSION_DENIED" } } });
      }
      const song = DEEZER.find((item) => url.searchParams.get("q").startsWith(item.artist));
      return route.fulfill({ json: { items: song ? [{ id: { videoId: "vid" + song.id + "aaaaa" } }] : [] } });
    }
    if (url.pathname.endsWith("/videos")) {
      const items = url.searchParams.get("id").split(",").map((id) => {
        const song = DEEZER.find((item) => "vid" + item.id + "aaaaa" === id);
        return { id, snippet: { title: song.artist + " - " + song.title + " (Official Video)", channelTitle: song.artist }, statistics: { viewCount: "250000000" }, status: { privacyStatus: "public" }, contentDetails: { duration: "PT3M40S" } };
      });
      return route.fulfill({ json: { items } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores, "errores de JavaScript en la página").toEqual([]);
});

async function buscar(page) {
  await page.locator("#find-music-references").click();
  const llave = page.locator("#llave-dialog");
  if (await llave.waitFor({ timeout: 3000 }).then(() => true, () => false)) await page.locator("#llave-confirmar").click();
}

async function cancionLista(page) {
  await page.goto("/");
  await page.locator('label:has(input[name="project-kind"][value="music"])').click();
  await page.locator("#music-bpm").evaluate((input) => { input.value = "135.1"; input.dispatchEvent(new Event("change", { bubbles: true })); });
  const tarjeta = page.locator("#reference-card");
  if (await tarjeta.getAttribute("data-folded") === "true") await tarjeta.locator(":scope > .card-heading").click();
  await page.locator("#song-feel details").evaluate((d) => { d.open = true; });
  await page.locator('#song-feel label:has(input[name="feel-rhythm"][value="Bailable"])').click();
  await page.locator('#song-feel label:has(input[name="feel-genre"][value="Merengue"])').click();
}

test("si YouTube falla con una canción sigue con las demás, y no vuelve a gastar cuota en las ya buscadas", async ({ page }) => {
  test.setTimeout(60000);
  await cancionLista(page);
  sinCuota = new Set(["Daddy Yankee"]);
  await buscar(page);
  await expect(page.locator("#music-reference-status")).toContainText("2 referencias cumplen", { timeout: 30000 });
  await expect(page.locator("#music-reference-status")).toContainText("Se acabó la cuota gratis de YouTube");
  expect(busquedas).toHaveLength(3);
  // Otra vez: solo se busca la que falló; las otras dos se recuerdan.
  sinCuota = new Set();
  await buscar(page);
  await expect(page.locator("#music-reference-status")).toContainText("3 referencias cumplen", { timeout: 30000 });
  expect(busquedas).toHaveLength(4);
  expect(busquedas[3]).toContain("Daddy Yankee");
});

test("sin cuota de YouTube para ninguna, dice la causa real", async ({ page }) => {
  test.setTimeout(60000);
  await cancionLista(page);
  sinCuota = new Set(DEEZER.map((song) => song.artist));
  await buscar(page);
  await expect(page.locator("#music-reference-status")).toContainText("no pude comprobar sus videoclips en YouTube: Se acabó la cuota gratis de YouTube", { timeout: 30000 });
  await expect(page.locator("#music-reference-status")).toHaveAttribute("data-tone", "error");
});

test("las canciones de Deezer se comparan con la tuya y las que solo coinciden en tempo van aparte", async ({ page }, testInfo) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page.locator('label:has(input[name="project-kind"][value="music"])').click();
  await page.locator("#music-bpm").evaluate((input) => { input.value = "135.1"; input.dispatchEvent(new Event("change", { bubbles: true })); });
  const tarjeta = page.locator("#reference-card");
  if (await tarjeta.getAttribute("data-folded") === "true") await tarjeta.locator(":scope > .card-heading").click();
  await page.locator("#song-feel details").evaluate((d) => { d.open = true; });
  await page.locator('#song-feel label:has(input[name="feel-rhythm"][value="Bailable"])').click();
  await page.locator('#song-feel label:has(input[name="feel-voice"][value="Desafiante"])').click();
  await page.locator('#song-feel label:has(input[name="feel-genre"][value="Merengue"])').click();
  await page.locator("#find-music-references").click();
  const llave = page.locator("#llave-dialog");
  if (await llave.waitFor({ timeout: 3000 }).then(() => true, () => false)) await page.locator("#llave-confirmar").click();
  await expect(page.locator("#music-reference-status")).toContainText("3 referencias cumplen", { timeout: 30000 });

  // A Gemini se le preguntó por las 3 canciones de Deezer, con las listas cerradas.
  const pedido = testInfo.pedidos.find((cuerpo) => cuerpo.includes("Estas son canciones reales y conocidas"));
  expect(pedido).toContain("101 | Juan Luis Guerra · La Bilirrubina");
  expect(pedido).toContain("103 | Artista Rara · Canción Desconocida");

  const recomendaciones = await page.evaluate(() => window.contraplano.state.music.recommendations);
  const porTitulo = Object.fromEntries(recomendaciones.map((ref) => [ref.title.split(" - ")[1].split(" (")[0], ref]));
  // Se aceptan minúsculas; lo que no está en la lista («Energetic») y el id que no pidió se descartan.
  expect(porTitulo["La Bilirrubina"]).toMatchObject({ genre: "Merengue", videoType: "Interpretación", rhythm: ["Bailable", "Enérgica"], voice: ["Alegre"] });
  expect(porTitulo.Limbo).toMatchObject({ genre: "Reguetón" });
  expect(porTitulo.Limbo.rhythm).toBeUndefined();
  expect(porTitulo["Canción Desconocida"].genre).toBeUndefined();

  // Recomendadas: solo las 2 con datos; la primera se parece en sensación y género.
  const visibles = page.locator("#music-suggestions > .reference-card");
  await expect(visibles).toHaveCount(2);
  await expect(visibles.first()).toContainText("La Bilirrubina");
  await expect(visibles.first()).toContainText(/Se parece en: tempo · sensación bailable, enérgica Inferido por la IA · género merengue/);
  await expect(visibles.first()).toContainText("No se parece en: interpretación alegre (tu canción: desafiante)");
  await expect(visibles.nth(1)).toContainText("No se parece en: género reguetón (tu canción: merengue)");
  // La que solo coincide en tempo va aparte, plegada, y no cuenta como recomendación.
  const aparte = page.locator("#music-suggestions .tempo-only");
  await expect(aparte.locator(":scope > summary")).toHaveText("1 coincide solo en el tempo");
  await expect(aparte).not.toHaveAttribute("open", "");
  await expect(aparte).toContainText("Canción Desconocida");
  await expect(page.locator("#music-suggestions .reference-stale")).toHaveCount(0);
  await expect(page.locator("#listen-references")).toHaveText(/Escuchar estas 2/);
});

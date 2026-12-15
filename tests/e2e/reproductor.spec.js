// El reproductor con capas (reproductor.html?demo=narrativo): voces con lipsync, narración, efectos y música de fondo.
// Todo el sonido se carga antes de reproducir; la música se estira, se divide y se deshace; lo elegido se guarda aparte.
import { test, expect } from "@playwright/test";

const R = (page, fn) => page.evaluate(fn);

test.beforeEach(async ({ page }) => {
  await page.goto("/reproductor.html?demo=narrativo");
  await expect(page.locator(".ab.music")).toHaveCount(1);
});

test("muestra las capas y carga todo el sonido antes de reproducir", async ({ page }) => {
  await expect(page.locator(".ab.voz")).toHaveCount(4);
  await expect(page.locator(".ab.narr").first()).toBeVisible();
  await expect(page.locator(".ab.sfx").first()).toBeVisible();
  await expect.poll(() => R(page, () => window.__reproductor.AU.jobs.size + window.__reproductor.AU.queue.length)).toBe(0);
  const listos = await R(page, () => window.__reproductor.AU.buf.size);
  const usados = await R(page, () => new Set(window.__reproductor.AU.blocks.map(b => b.key)).size);
  expect(listos).toBe(usados);
});

test("la música se elige, se divide en el cabezal, se deshace y se guarda", async ({ page }) => {
  await page.locator('.cut[data-i="3"]').click();
  await page.locator("#tool-music").click();
  await expect(page.locator("#ctx")).toContainText("Música");
  await page.locator("#tool-split").click();
  await expect(page.locator(".ab.music")).toHaveCount(2);
  const tramos = await R(page, () => window.__reproductor.data.audio.music.map(m => [m.start, m.end]));
  expect(tramos).toEqual([[0, 8.5], [8.5, 36]]);
  await page.locator("#undo").click();
  await expect(page.locator(".ab.music")).toHaveCount(1);
  await page.locator("#redo").click();
  await expect(page.locator(".ab.music")).toHaveCount(2);
});

test("los bloques con lipsync van pegados a su corte y la hoja del corte se abre abajo", async ({ page }) => {
  await page.locator(".ab.voz").first().click();
  await expect(page.locator("#ctx")).toContainText("pegado a su corte");
  await page.locator("#tool-done").click();
  await page.locator("#tool-cut").click();
  await expect(page.locator("#cut-name")).toContainText("Corte 01");
});

test("al reproducir, el reloj avanza y suenan los bloques agendados", async ({ page }) => {
  await expect.poll(() => R(page, () => window.__reproductor.AU.jobs.size + window.__reproductor.AU.queue.length)).toBe(0);
  await page.locator("#play").click();
  await expect.poll(() => R(page, () => window.__reproductor.S.t), { timeout: 5000 }).toBeGreaterThan(0.5);
  expect(await R(page, () => window.__reproductor.AU.nodes.length)).toBeGreaterThan(4);
  await page.locator("#play").click();
});

test("exporta el video final con su sonido, la mezcla, las pistas, subtítulos y la línea de tiempo", async ({ page }) => {
  await page.goto("/reproductor.html?demo=narrativo&vista=final");
  await expect.poll(() => R(page, () => Boolean(window.contraplanoFinal?.estado().listo))).toBe(true);
  const r = await R(page, async () => {
    const res = await window.contraplanoFinal.exportar({ calidad: 720, video: true, wav: true, pistas: true, srt: true, xml: true });
    const video = Object.entries(res.archivos).find(([k]) => /\.(mp4|webm)$/.test(k));
    const url = URL.createObjectURL(video[1]);
    const meta = await new Promise(ok => { const v = document.createElement("video"); v.onloadedmetadata = () => ok([v.duration, v.videoWidth, v.videoHeight]); v.onerror = () => ok(null); v.src = url; });
    return { nombres: Object.keys(res.archivos).sort(), meta, srt: await res.archivos["la-azotea-ep-01-subtitulos-es.srt"].text(), xml: await res.archivos["la-azotea-ep-01-linea-de-tiempo.xml"].text(), avisos: res.avisos };
  });
  expect(r.nombres).toEqual([
    "la-azotea-ep-01-final-720p.mp4", "la-azotea-ep-01-linea-de-tiempo.xml", "la-azotea-ep-01-mezcla.wav",
    "la-azotea-ep-01-pista-efectos.wav", "la-azotea-ep-01-pista-musica.wav", "la-azotea-ep-01-pista-narracion.wav", "la-azotea-ep-01-pista-voces.wav",
    "la-azotea-ep-01-subtitulos-es.srt",
  ]);
  expect(r.meta[0]).toBeCloseTo(36, 0);
  expect(r.meta.slice(1)).toEqual([1280, 720]);
  expect(r.srt).toContain("Mara: ¿Escuchaste eso?");
  expect(r.xml).toContain("<xmeml version=\"5\">");
  expect(r.avisos.filter(a => a.startsWith("No encontré"))).toEqual([]);
  await expect(page.locator("header")).toBeHidden();
  await expect(page.locator("#tl")).toBeHidden();
});

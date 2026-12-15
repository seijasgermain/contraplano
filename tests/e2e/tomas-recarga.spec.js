// Las tomas largas no se borran al recargar (15-dic-2026). Antes, el proyecto abierto se leía antes de cargar
// las tomas: llegaba sin ellas, se guardaba así en el navegador y luego en Drive.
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

const ID = "bbbbbbbbbbbbbbb1";
const plan = {
  title: "A las 8", summary: "S", visual: "V", duration: 60, format: "9:16", revision: 0,
  chapters: [{ title: "Azotea", story: "Llega" }],
  cuts: [
    { chapter: 0, shot: "Plano general", camera: "Fija", action: "Mira", duration: 30 },
    { chapter: 0, shot: "Primer plano", camera: "Fija", action: "Sonríe", duration: 30 },
  ],
  cast: [], locations: [],
};
const proyecto = { version: 1, id: ID, name: "A las 8", url: "", story: "Una historia", referenceDraft: "", duration: 60, format: "9:16",
  updated: "2026-12-14T10:00:00.000Z", revision: 0, plan };

test("las tomas largas del proyecto abierto siguen ahí después de recargar", async ({ page }) => {
  await apisFalsas(page, { drive: { configured: false, connected: false } });
  await page.addInitScript((p) => {
    if (sessionStorage.getItem("sembrado")) return;
    sessionStorage.setItem("sembrado", "1");
    localStorage.setItem("contraplano:project:" + p.id, JSON.stringify(p));
    localStorage.setItem("contraplano:active", p.id);
  }, proyecto);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => window.contraplano?.state?.id)).toBe(ID);

  // La clave de la propuesta (planKeyOf en dominio/proyecto.js) para que las tomas valgan para este guion.
  const tomas = await page.evaluate(() => {
    const plan = window.contraplano.state.plan;
    const text = plan.revision + "|" + plan.cuts.map(cut => cut.chapter + ":" + cut.shot).join("\n") + "|" + Math.round(plan.cuts.at(-1).end * 10);
    let hash = 5381;
    for (let index = 0; index < text.length; index++) hash = (hash * 33 + text.charCodeAt(index)) >>> 0;
    const takes = { key: hash.toString(36), list: [{ id: "t1", cuts: [1, 2], mode: "image", runs: 2, prompt: "Toma de prueba", promptFor: "x" }] };
    const guardado = JSON.parse(localStorage.getItem("contraplano:project:" + window.contraplano.state.id));
    guardado.takes = takes;
    localStorage.setItem("contraplano:project:" + guardado.id, JSON.stringify(guardado));
    return takes;
  });

  await page.reload();
  await expect.poll(() => page.evaluate(() => window.contraplano?.state?.id)).toBe(ID);
  expect(await page.evaluate(() => window.contraplano.state.takes)).toEqual(tomas);
  const borrador = await page.evaluate((id) => JSON.parse(localStorage.getItem("contraplano:project:" + id)), ID);
  expect(borrador.takes).toEqual(tomas);
});

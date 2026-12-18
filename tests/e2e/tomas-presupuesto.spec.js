// Tomas largas en el presupuesto y armadas solas al escribir los prompts (diseño 17-dic-2026).
// La "IA" es falsa (tests/e2e/apis-falsas.js): no hay gasto. CAPTURAS=carpeta guarda capturas.
import { expect, test } from "@playwright/test";
import { apisFalsas, sinRedExterna } from "./apis-falsas.js";

const CAPTURAS = process.env.CAPTURAS;
const captura = async (page, nombre, testInfo) => {
  if (CAPTURAS) await page.screenshot({ path: CAPTURAS + "/" + testInfo.project.name + "-" + nombre + ".png", fullPage: false });
};

test.beforeEach(async ({ page }, testInfo) => {
  testInfo.errores = [];
  page.on("pageerror", (error) => testInfo.errores.push(error.message));
  await sinRedExterna(page);
  await apisFalsas(page);
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.errores).toEqual([]);
});

test("con MAGI-2 el presupuesto ofrece tomas largas y la boca de MAGI-2, y las tomas se arman solas", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.evaluate(() => window.contraplano.loadDemo());
  await page.locator('label:has(input[name="style-visual"][value="Realista cinematográfico"])').click();
  await page.locator("#propose").click();
  await page.getByRole("button", { name: "Aprobar propuesta" }).click();
  const card = page.locator("#budget-card");
  await card.locator("summary", { hasText: "Modelos por tarea" }).click();
  await page.waitForTimeout(300);

  // Con Kling no hay tomas largas.
  await page.locator("#budget-model-video").selectOption("kling@720p");
  await expect(page.locator("#budget-takes-on")).toHaveCount(0);

  await page.locator("#budget-model-video").selectOption("magi@1080p");
  // Proyecto nuevo: tomas largas recomendadas y ya elegidas.
  await expect(page.locator("#budget-takes-on")).toHaveAttribute("aria-pressed", "true");
  const conTomas = await page.locator(".budget-row[data-task='video'] .budget-row-base").textContent();
  await page.locator("#budget-takes-off").click();
  await expect(page.locator("#budget-takes-off")).toHaveAttribute("aria-pressed", "true");
  const porCorte = await page.locator(".budget-row[data-task='video'] .budget-row-base").textContent();
  const num = (t) => Number(t.replace(/[^\d,]/g, "").replace(",", "."));
  expect(num(conTomas)).toBeLessThanOrEqual(num(porCorte));
  await page.locator("#budget-takes-on").click();
  await expect(page.locator("#budget-takes-on")).toHaveAttribute("aria-pressed", "true");

  // La boca la hace MAGI-2: el lipsync no se paga.
  await page.locator("#budget-model-lipsync").selectOption("magi-boca");
  await expect(page.locator(".budget-row[data-task='lipsync'] .budget-row-base")).toHaveText("US$ 0,00");
  await expect(page.locator(".budget-row[data-task='lipsync']")).toContainText("la boca la hace MAGI-2");
  // Sand AI por lote: las tomas bajan de precio y aparece Sand AI para recargar.
  const antes = await page.locator(".budget-row[data-task='video'] .budget-row-base").textContent();
  await page.locator("#budget-batch-on").click();
  await expect(page.locator("#budget-batch-on")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".budget-row[data-task='video']")).toContainText("por lote");
  const despues = await page.locator(".budget-row[data-task='video'] .budget-row-base").textContent();
  expect(num(despues)).toBeLessThanOrEqual(num(antes));
  await expect(page.locator("#budget-card")).toContainText("Sand AI");
  expect(await page.evaluate(() => window.contraplano.state.budget.lote)).toBe(true);
  if (await page.locator(".budget-take-fold summary").count()) await page.locator(".budget-take-fold summary").click();
  await captura(page, "presupuesto-tomas", testInfo);
  const b = await page.evaluate(() => window.contraplano.state.budget);
  expect(b).toMatchObject({ tomas: true, boca: true });

  await page.locator("#approve-budget").click();
  await page.locator("#generate-prompts").click();
  await expect.poll(() => page.evaluate(() => Boolean(window.contraplano.state.prompts?.length)), { timeout: 20000 }).toBe(true);
  // Las tomas que ahorran segundos quedaron armadas, de hasta 10 s cada una.
  const tomas = await page.evaluate(() => (window.contraplano.state.takes?.list || []).map((t) => window.tomas.layout(t.cuts).total));
  for (const s of tomas) expect(s).toBeLessThanOrEqual(10);
  // Con cortes cortos del mismo lugar y personas, autoArm arma tomas de hasta 10 s y los de lipsync aparte.
  const armadas = await page.evaluate(() => {
    const st = window.contraplano.state;
    st.plan.cuts.forEach((c, i) => { c.start = i * 1.2; c.end = i * 1.2 + 1.2; c.duration = 1.2; });
    st.takes = null;
    window.tomas.autoArm();
    return (st.takes?.list || []).map((t) => ({ seg: window.tomas.layout(t.cuts).total, lip: t.cuts.map((n) => st.plan.cuts[n - 1].lipsync === true) }));
  });
  // Una toma con cortes de lipsync se pide con la letra entre comillas y sin música (boca de MAGI-2).
  const texto = await page.evaluate(() => {
    const lips = window.contraplano.state.plan.cuts.filter((c) => c.lipsync).map((c) => c.index);
    return window.tomas.promptOf({ id: "t99", cuts: lips, mode: "image", runs: 0 }).text;
  });
  expect(texto).toContain("\"Pensé que ya no llegaría\"");
  expect(texto).toMatch(/no music|sin música/i);
  expect(texto).toMatch(/\[Key constraints\]|\[Restricciones clave\]/);
  expect(texto).toMatch(/must not appear in the image|no deben verse en la imagen/);
  for (const t of armadas) {
    expect(t.seg).toBeLessThanOrEqual(10);
    expect(new Set(t.lip).size).toBe(1);
  }
  await captura(page, "prompts-tomas", testInfo);
});

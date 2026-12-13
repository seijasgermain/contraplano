// Cuentas de punta a punta: la app armada + el Worker real + base de datos D1 local (vacía al empezar).
// Las pruebas van en orden: primero se crea la administradora, luego se invita a otra persona.
import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const ADMIN = { email: "belkis@example.com", clave: "una-clave-larga-1" };
const ANA = { email: "ana@example.com", clave: "otra-clave-larga-2" };
let enlaceAna = "";

// Las IA y Drive no se usan aquí; las fuentes externas se bloquean para no depender de internet.
test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
});

const appArrancada = (page) => page.evaluate(() => typeof window.contraplano === "object");

async function entrar(page, { email, clave }) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await page.locator("dialog[open]").getByLabel("Correo", { exact: true }).fill(email);
  await page.locator("dialog[open]").getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test("la primera vez pide crear la cuenta de administradora y luego abre la app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Crea tu cuenta de administradora" })).toBeVisible();
  // Sin cuenta, la app no arranca detrás (solo se ve el HTML de fondo, tapado).
  expect(await appArrancada(page)).toBe(false);
  // Algo guardado en este navegador antes de las cuentas: debe pasar a la cuenta de la administradora.
  await page.evaluate(() => localStorage.setItem("contraplano:provider", "claude"));
  await page.locator("dialog[open]").getByLabel("Nombre", { exact: true }).fill("Belkis");
  await page.locator("dialog[open]").getByLabel("Correo", { exact: true }).fill(ADMIN.email);
  await page.locator("dialog[open]").getByLabel("Contraseña (mínimo 10 caracteres)", { exact: true }).fill(ADMIN.clave);
  await page.getByRole("button", { name: "Crear cuenta y entrar" }).click();
  await expect.poll(() => appArrancada(page)).toBe(true);
  await expect(page.locator("#cuenta-menu")).toBeVisible();
  const copiado = await page.evaluate(() => Object.keys(localStorage).find((clave) => /^u:[^:]+:contraplano:provider$/.test(clave)));
  expect(copiado).toBeTruthy();
  expect(await page.evaluate((clave) => localStorage.getItem(clave), copiado)).toBe("claude");
});

test("la pantalla de entrar no se puede cerrar con Escape", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("una contraseña equivocada muestra un mensaje y no entra", async ({ page }) => {
  await entrar(page, { email: ADMIN.email, clave: "equivocada-123" });
  await expect(page.locator("#cuenta-dialog .status")).toHaveText("Correo o contraseña incorrectos.");
  expect(await appArrancada(page)).toBe(false);
});

test("la administradora invita a Ana desde Administración", async ({ page }) => {
  await entrar(page, ADMIN);
  await page.locator("#cuenta-menu").click();
  await expect(page.locator("#cuenta-panel")).toContainText("administradora");
  await page.getByRole("button", { name: "Administración" }).click();
  await expect(page.locator("#admin-panel")).toContainText(ADMIN.email);
  await page.locator("dialog[open]").getByLabel("Correo", { exact: true }).fill(ANA.email);
  await page.locator("dialog[open]").getByLabel(/Límite de gasto/).fill("5");
  await page.getByRole("button", { name: "Crear enlace de invitación" }).click();
  const enlace = page.locator(".cuenta-enlace input");
  await expect(enlace).toHaveValue(/\/\?enlace=/);
  enlaceAna = await enlace.inputValue();
});

test("Ana usa el enlace, crea su contraseña y entra sin ver Administración", async ({ browser }) => {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  await page.goto(enlaceAna.replace(/^https?:\/\/[^/]+/, "http://127.0.0.1:8788"));
  await expect(page.getByRole("heading", { name: "Te invitaron a Contraplano" })).toBeVisible();
  await expect(page.locator("#cuenta-dialog")).toContainText(ANA.email);
  await page.locator("dialog[open]").getByLabel("Tu nombre", { exact: true }).fill("Ana");
  await page.locator("dialog[open]").getByLabel(/Contraseña/).fill(ANA.clave);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect.poll(() => appArrancada(page)).toBe(true);
  expect(page.url()).not.toContain("enlace=");
  await page.locator("#cuenta-menu").click();
  await expect(page.locator("#cuenta-panel")).toContainText("de US$ 5.00");
  await expect(page.getByRole("button", { name: "Administración" })).toHaveCount(0);
  await contexto.close();
});

test("el enlace de invitación ya no sirve una segunda vez", async ({ browser }) => {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await page.goto(enlaceAna.replace(/^https?:\/\/[^/]+/, "http://127.0.0.1:8788"));
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(page.locator("#cuenta-dialog")).toContainText("ya se usó o venció");
  await contexto.close();
});

test("lo que Ana guarda en el navegador queda en su propia cuenta", async ({ page }) => {
  await entrar(page, ANA);
  await expect.poll(() => appArrancada(page)).toBe(true);
  await page.getByPlaceholder("Proyecto sin título").fill("Proyecto de Ana");
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((clave) => clave.includes("contraplano:project:")))).not.toEqual([]);
  const claves = await page.evaluate(() => Object.keys(localStorage).filter((clave) => clave.includes("contraplano:project:")));
  for (const clave of claves) expect(clave).toMatch(/^u:[0-9a-f-]{36}:contraplano:project:/);
});

test("salir vuelve a la pantalla de entrar", async ({ page }) => {
  await entrar(page, ANA);
  await expect.poll(() => appArrancada(page)).toBe(true);
  await page.locator("#cuenta-menu").click();
  await page.getByRole("button", { name: "Salir", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("si la administradora desactiva a Ana, Ana ya no puede entrar", async ({ page, browser }) => {
  await entrar(page, ADMIN);
  await page.locator("#cuenta-menu").click();
  await page.getByRole("button", { name: "Administración" }).click();
  const fila = page.locator(".cuenta-fila", { hasText: ANA.email });
  await fila.getByRole("button", { name: "Desactivar" }).click();
  await expect(page.locator(".cuenta-fila", { hasText: ANA.email })).toContainText("desactivada");

  const contexto = await browser.newContext();
  const otra = await contexto.newPage();
  await entrar(otra, ANA);
  await expect(otra.locator("#cuenta-dialog .status")).toContainText("desactivada");
  await contexto.close();
});

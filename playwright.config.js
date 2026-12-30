// Pruebas de recorrido en un navegador real, en teléfono y escritorio. Nunca llaman a APIs reales.
import { defineConfig, devices } from "@playwright/test";


export default defineConfig({
  // Las capturas de referencia se crean en GitHub (imagen fija de Playwright) para que siempre se comparen
  // con el mismo navegador y las mismas fuentes. Fuera de GitHub las pruebas de captura se saltan.
  snapshotPathTemplate: "tests/e2e/capturas/{arg}-{projectName}{ext}",
  timeout: 30_000,
  expect: { timeout: 7_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled" } },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://127.0.0.1:4173", trace: "off", locale: "es-PE", timezoneId: "America/Lima" },
  webServer: [
    { command: process.env.RAIZ ? "node tests/e2e/servidor.mjs" : "npm run build && node tests/e2e/servidor.mjs", url: "http://127.0.0.1:4173/", reuseExistingServer: !process.env.CI },
    // La nube de verdad (worker/ + base de datos D1 local, vacía en cada corrida) para probar las cuentas.
    // Sin Cloudflare Access (CLOUDFLARE_ACCESS=no): la primera administradora es ADMIN_EMAIL.
    {
      command: "rm -rf .wrangler/pruebas && npx wrangler dev --port 8788 --ip 127.0.0.1 --persist-to .wrangler/pruebas --var CLOUDFLARE_ACCESS:no --var ADMIN_EMAIL:belkis@example.com",
      url: "http://127.0.0.1:8788/",
      env: { WRANGLER_SEND_METRICS: "false" },
      timeout: 120_000,
      reuseExistingServer: false,
    },
    // Staging en modo simulado (SIMULADO=si en env.staging): la IA y los medios responden con ejemplos.
    // LLAVE_ADMIN_LIBRE: cada prueba abre un navegador nuevo (otro "dispositivo") y la administración lo activa sola.
    // Se entra por localhost porque la huella (WebAuthn) no acepta una IP como sitio.
    {
      command: "rm -rf .wrangler/simulado && npx wrangler dev --env staging --port 8789 --ip 127.0.0.1 --persist-to .wrangler/simulado --var ADMIN_EMAIL:belkis@example.com --var LLAVE_ADMIN_LIBRE:si --var TOKEN_KEY:clave-de-prueba-para-cifrar --var HIGGSFIELD_SIMULADO:si",
      url: "http://127.0.0.1:8789/",
      env: { WRANGLER_SEND_METRICS: "false" },
      timeout: 120_000,
      reuseExistingServer: false,
    },
  ],
  projects: [
    { name: "escritorio", testDir: "tests/e2e", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
    { name: "telefono", testDir: "tests/e2e", use: { ...devices["Pixel 7"] } },
    { name: "simulado", testDir: "tests/simulado", fullyParallel: false, use: { ...devices["Pixel 7"], baseURL: "http://localhost:8789" } },
    { name: "cuentas", testDir: "tests/nube", fullyParallel: false, use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:8788" } },
  ],
});

// Pruebas de recorrido en un navegador real, en teléfono y escritorio. Nunca llaman a APIs reales.
import { defineConfig, devices } from "@playwright/test";


export default defineConfig({
  testDir: "tests/e2e",
  // Las capturas de referencia se crean en GitHub (imagen fija de Playwright) para que siempre se comparen
  // con el mismo navegador y las mismas fuentes. Fuera de GitHub las pruebas de captura se saltan.
  snapshotPathTemplate: "{testDir}/capturas/{arg}-{projectName}{ext}",
  timeout: 30_000,
  expect: { timeout: 7_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled" } },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://127.0.0.1:4173", trace: "off", locale: "es-PE", timezoneId: "America/Lima" },
  webServer: { command: process.env.RAIZ ? "node tests/e2e/servidor.mjs" : "npm run build && node tests/e2e/servidor.mjs", url: "http://127.0.0.1:4173/", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
    { name: "telefono", use: { ...devices["Pixel 7"] } },
  ],
});

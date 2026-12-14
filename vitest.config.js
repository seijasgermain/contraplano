// Pruebas unitarias y del Worker (rápidas, sin navegador). Las de recorrido van con Playwright.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.js"],
    environment: "node",
    // npm run test:cobertura: las reglas (src/dominio y los datos de las zonas) deben quedar cubiertas al menos al 80 %.
    coverage: {
      include: ["src/dominio/**", "src/pantallas/*-datos.js", "compartido/**", "worker/**"],
      reporter: ["text-summary", "text"],
      thresholds: { "src/dominio/**": { lines: 80, functions: 80 } },
    },
  },
});

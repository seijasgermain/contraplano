// Pruebas unitarias y del Worker (rápidas, sin navegador). Las de recorrido van con Playwright.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.js"],
    environment: "node",
  },
});

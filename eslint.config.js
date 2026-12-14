// Revisión de errores comunes (variables sin definir, sin usar, etc.). No cambia el estilo del código.
import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: [".wrangler/", "dist/", "node_modules/", "test-results/", "playwright-report/", "coverage/"] },
  js.configs.recommended,
  {
    rules: {
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    files: ["worker/**/*.js", "compartido/**/*.js"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { ...globals.serviceworker } },
  },
  {
    files: ["src/**/*.js"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { ...globals.browser, google: "readonly", tomas: "readonly", recorteMp4: "readonly" } },
    // Código heredado: estos avisos se limpian en las etapas 4 a 6, sin bloquear.
    rules: { "preserve-caught-error": "warn", "no-useless-assignment": "warn", "no-unused-vars": ["warn", { args: "none", caughtErrors: "none" }] },
  },
  {
    // Funciona también en Node (pruebas del recorte): exporta con module.exports si existe.
    files: ["src/recorte-mp4.js"],
    languageOptions: { globals: { module: "readonly" } },
  },
  {
    files: ["tests/**/*.js", "*.config.js", "tests/e2e/servidor.mjs"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { ...globals.node, ...globals.browser, app: "readonly" } },
    rules: { "no-empty-pattern": "off" },
  },
];

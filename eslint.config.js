// Revisión de errores comunes (variables sin definir, sin usar, etc.). No cambia el estilo del código.
import js from "@eslint/js";
import globals from "globals";

// Prohíbe importar desde las capas de afuera (por ruta relativa: ../proveedores/x.js, ./app.js…).
const capas = (reglas) => reglas.map(([files, prohibidas, message]) => ({
  files: [files],
  rules: { "no-restricted-imports": ["error", { patterns: [{ group: prohibidas.flatMap(capa => capa.endsWith(".js") ? ["**/" + capa] : ["**/" + capa + "/**", "**/" + capa]), message }] }] },
}));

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
  // Regla de dependencias (arquitectura limpia): cada capa solo mira hacia adentro.
  // pantallas → casos → dominio; proveedores cumplen los tratos de los casos. main.js arma el equipo.
  ...capas([
    ["src/dominio/**/*.js", ["casos", "proveedores", "pantallas", "app.js"], "El dominio (reglas) no depende de nada: ni de pantallas, ni de proveedores, ni de casos."],
    ["src/casos/**/*.js", ["proveedores", "pantallas", "app.js"], "Los casos de uso reciben sus proveedores desde main.js; no los importan ni conocen las pantallas."],
    ["src/proveedores/**/*.js", ["casos", "pantallas", "app.js"], "Un proveedor solo traduce hacia afuera: no conoce casos ni pantallas."],
    ["src/pantallas/**/*.js", ["proveedores", "app.js"], "Las pantallas no llaman a proveedores: piden la acción a un caso de uso."],
    ["worker/dominio/**/*.js", ["casos", "proveedores", "entrada", "datos"], "El dominio de la nube son reglas puras: no conoce la base de datos ni las rutas."],
    ["worker/casos/**/*.js", ["proveedores", "entrada"], "Los casos de la nube usan el dominio y sus datos; los proveedores se les pasan desde las rutas."],
    ["worker/proveedores/**/*.js", ["casos", "entrada", "datos"], "Un proveedor de la nube solo habla con el exterior (Access, IA, Google)."],
  ]),
  {
    // Funciona también en Node (pruebas del recorte): exporta con module.exports si existe.
    files: ["src/proveedores/recorte-mp4.js"],
    languageOptions: { globals: { module: "readonly" } },
  },
  {
    files: ["tests/**/*.js", "*.config.js", "tests/e2e/servidor.mjs"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { ...globals.node, ...globals.browser, app: "readonly" } },
    rules: { "no-empty-pattern": "off" },
  },
];

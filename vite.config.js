// Armado de la app: junta src/ en un solo index.html (como antes), así la política de seguridad (CSP)
// y la publicación en Cloudflare no cambian. Los archivos de public/ se copian tal cual.
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    // Sin minificar: el resultado se puede leer y comparar con la versión anterior.
    minify: false,
    cssMinify: false,
    modulePreload: false,
  },
});

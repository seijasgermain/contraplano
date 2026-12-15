// Segundo armado: el motor que arma el video final (src/proveedores/motor-video.js, con Mediabunny)
// va aparte en dist/exportar.js. Lo carga reproductor.html solo al exportar, así la app no crece.
import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  build: {
    outDir: "dist",
    emptyOutDir: false,
    target: "es2022",
    minify: true,
    lib: { entry: "src/proveedores/motor-video.js", formats: ["es"], fileName: () => "exportar.js" },
  },
});

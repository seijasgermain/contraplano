// Los videos de muestra del modo simulado deben poder recortarse igual que los reales (recorte-mp4).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "../../src/proveedores/recorte-mp4.js";

const recorte = globalThis.recorteMp4;

describe("videos de muestra del modo simulado", () => {
  for (const formato of ["16x9", "9x16"]) {
    it(formato + ": dura 15 s y se recorta a 3,4 s exactos", () => {
      const datos = readFileSync("public/simulado/video-" + formato + ".mp4").buffer;
      const info = recorte.info(datos);
      expect(info.duration).toBeGreaterThanOrEqual(14.9);
      const corto = recorte.trim(datos, 1, 3.4);
      expect(recorte.info(corto.bytes).duration).toBeCloseTo(3.4, 1);
    });
  }
});

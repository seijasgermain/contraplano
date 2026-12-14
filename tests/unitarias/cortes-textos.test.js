// Textos de la línea de cortes (src/dominio/cortes.js).
import { describe, expect, it } from "vitest";
import { CUTBAR_COLORS, cutRange, gapWarning, savedVideoText, sectionColor } from "../../src/dominio/cortes.js";

describe("cortes", () => {
  it("cutRange junta los cortes seguidos", () => {
    const cuts = [1, 2, 3, 4, 6, 8, 9].map(index => ({ index }));
    expect(cutRange(cuts)).toBe("cortes 01–04, 06, 08 y 09");
    expect(cutRange([{ index: 5 }, { index: 5 }])).toBe("corte 05");
  });

  it("«Coro» y «Coro 2» comparten color", () => {
    expect(sectionColor("Coro", 1)).toBe(sectionColor("Coro 2", 4));
    expect(CUTBAR_COLORS).toContain(sectionColor("", 3));
  });

  it("el aviso al guardar dice si el video quedó corto o entero", () => {
    expect(savedVideoText("Video", { file: "corte-03.mp4", dur: 2, short: true })).toBe("Video guardado como corte-03.mp4. Ojo: dura 2 s, menos que el corte.");
    expect(savedVideoText("Video", { file: "a.mp4", dur: 3.04, full: { file: "a-completo.mp4", dur: 5 } })).toContain("exacto al corte (3 s)");
    expect(savedVideoText("Video", { takeText: "toma" })).toBe("toma");
    expect(gapWarning([{ label: "la cara" }, { label: "el lugar" }])).toMatch(/^El prompt no describe la cara y el lugar\./);
  });
});

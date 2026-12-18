import { describe, expect, it } from "vitest";
import { TOMA, agruparEnTomas, cabeEnToma, segundosDeToma } from "../../src/dominio/tomas-largas.js";

describe("tomas largas", () => {
  it("una toma paga los segundos enteros de sus planos con 0,3 s a cada lado entre ellos", () => {
    expect(segundosDeToma([1.1, 1.1])).toBe(4);
    expect(segundosDeToma(Array(6).fill(30 / 27))).toBe(10);
    expect(segundosDeToma([2])).toBe(4);
  });

  it("no pasa de 10 s ni de 6 planos", () => {
    expect(TOMA.max).toBe(10);
    expect(cabeEnToma(Array(7).fill(0.5))).toBe(false);
    expect(cabeEnToma([4, 4, 2])).toBe(false);
  });

  it("agrupa por lugar y personas, y deja solos a los que no tienen con quién", () => {
    const t = agruparEnTomas([
      { n: 1, d: 1, lip: false, grupo: "a" }, { n: 2, d: 1, lip: false, grupo: "b" }, { n: 3, d: 1, lip: false, grupo: "a" },
      { n: 4, d: 1, lip: true, grupo: "a" }, { n: 5, d: 12, lip: false, grupo: "a" },
    ]);
    expect(t).toEqual([
      { cortes: [1, 3], seg: 4, lip: false },
      { cortes: [2], seg: 4, lip: false },
      { cortes: [4], seg: 4, lip: true },
      { cortes: [5], seg: 12, lip: false },
    ]);
  });
});

describe("tomas que no ahorran", () => {
  it("cortes de 4 s o más se animan solos: en una toma pagarían más", () => {
    const t = agruparEnTomas([{ n: 1, d: 4, lip: false, grupo: "a" }, { n: 2, d: 5, lip: false, grupo: "a" }, { n: 3, d: 3.5, lip: false, grupo: "a" }]);
    expect(t.every((x) => x.cortes.length === 1)).toBe(true);
  });
});

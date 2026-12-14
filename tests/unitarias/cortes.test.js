// Lista de cortes del rediseño: escenas, estados y pestaña inicial.
import { describe, expect, it } from "vitest";
import { agruparPorEscena, corteListo, estadoPieza, palabras, pasaFiltro, pestanaInicial } from "../../src/pantallas/cortes-datos.js";

describe("agruparPorEscena", () => {
  it("respeta el orden de las escenas y de los cortes", () => {
    const cortes = [{ index: 1, chapter: 0 }, { index: 2, chapter: 0 }, { index: 3, chapter: 1 }];
    const grupos = agruparPorEscena(cortes, [{ title: "Azotea" }, { title: "Mercado" }]);
    expect(grupos.map((g) => [g.numero, g.titulo, g.cortes.map((c) => c.index)])).toEqual([[1, "Azotea", [1, 2]], [2, "Mercado", [3]]]);
  });

  it("un corte sin escena válida no se pierde", () => {
    const grupos = agruparPorEscena([{ index: 1, chapter: 7 }, { index: 2, chapter: 0 }], [{ title: "Azotea" }]);
    expect(grupos.at(-1)).toEqual({ numero: 0, titulo: "Sin escena", cortes: [{ index: 1, chapter: 7 }] });
  });
});

describe("estados", () => {
  it("lo generado en la app se distingue de lo pendiente, y usado manda", () => {
    expect(estadoPieza("pending", 1)).toBe("made");
    expect(estadoPieza("copied", 0)).toBe("copied");
    expect(estadoPieza("used", 0)).toBe("used");
    expect(estadoPieza("stale", 2)).toBe("stale");
  });

  it("listo = imagen y video usados", () => {
    expect(corteListo({ img: "used", vid: "used" })).toBe(true);
    expect(corteListo({ img: "used", vid: "made" })).toBe(false);
    expect(pasaFiltro("pending", false)).toBe(true);
    expect(pasaFiltro("ready", false)).toBe(false);
    expect(pasaFiltro("all", false)).toBe(true);
  });
});

describe("pestanaInicial", () => {
  it("abre el siguiente paso pendiente", () => {
    expect(pestanaInicial({ img: "pending", vid: "pending", lip: "none" })).toBe("image");
    expect(pestanaInicial({ img: "used", vid: "copied", lip: "pending" })).toBe("animation");
    expect(pestanaInicial({ img: "used", vid: "used", lip: "pending" })).toBe("lipsync");
    expect(pestanaInicial({ img: "used", vid: "used", lip: "made" })).toBe("image");
  });

  it("cuenta palabras", () => {
    expect(palabras("  Cinematic still,  close up ")).toBe(4);
    expect(palabras("")).toBe(0);
  });
});

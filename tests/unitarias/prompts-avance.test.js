// Avance de los prompts por lotes (src/dominio/prompts-avance.js).
import { describe, expect, it } from "vitest";
import { armarAvance, avanceVigente, restaurarAvance } from "../../src/dominio/prompts-avance.js";

const llave = { revision: 3, lang: "en", style: "abc" };

describe("avance de prompts", () => {
  it("se guarda y se lee de vuelta", () => {
    const escritos = new Map([[1, { image: "img 1", video: "vid 1", summary: null, marks: [] }], [2, { image: "img 2", video: "vid 2", summary: null, marks: [] }]]);
    const avance = restaurarAvance(JSON.parse(JSON.stringify(armarAvance(escritos, llave))));
    expect(avance.items.map(item => item.index)).toEqual([1, 2]);
    expect(avanceVigente(avance, llave)).toBe(avance);
  });

  it("no sirve para otra propuesta, idioma o estilo", () => {
    const avance = armarAvance(new Map([[1, { image: "a", video: "b" }]]), llave);
    expect(avanceVigente(avance, { ...llave, revision: 4 })).toBeNull();
    expect(avanceVigente(avance, { ...llave, lang: "es" })).toBeNull();
    expect(avanceVigente(avance, { ...llave, style: "x" })).toBeNull();
  });

  it("descarta lo mal formado", () => {
    expect(restaurarAvance(null)).toBeNull();
    expect(restaurarAvance({ ...llave, items: [{ index: 1, image: "", video: "v" }] })).toBeNull();
    expect(restaurarAvance({ ...llave, items: [{ index: 1, image: "i", video: "v" }, { index: 1, image: "j", video: "w" }] }).items).toHaveLength(1);
  });
});

describe("trabajo en la nube guardado en el proyecto", async () => {
  const { restaurarTrabajo } = await import("../../src/dominio/prompts-avance.js");
  it("se lee solo si está completo y bien formado", () => {
    const bueno = { id: "tp" + "a".repeat(24), revision: 2, lang: "es", style: "x", provider: "claude", model: "claude-sonnet-5-5", vistos: [0, 1, 1, -3], hechos: 48 };
    expect(restaurarTrabajo(bueno)).toMatchObject({ id: bueno.id, vistos: [0, 1], hechos: 48 });
    expect(restaurarTrabajo({ ...bueno, id: "otro" })).toBeNull();
    expect(restaurarTrabajo({ ...bueno, provider: "x" })).toBeNull();
  });
});

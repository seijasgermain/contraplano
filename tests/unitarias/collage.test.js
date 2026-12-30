import { describe, expect, it } from "vitest";
import { PLANTILLAS, ajustarLineas, calidadCollage, costoCollage, costoReferencias, costoSueltas, moverLinea, plantillaLooks, promptEscenario, promptPersonaje, promptVestuarios, recuadros } from "../../src/dominio/collage.js";
import { calcularPresupuesto, datosDelPlan, firmaPresupuesto, restaurarPresupuesto, tareaDelGasto, MARGEN_INICIAL } from "../../src/dominio/presupuesto.js";
import { reverseShot, sheetTargets, sheetTiers } from "../../src/dominio/fichas.js";

const adapter = (type, extra = {}) => ({ type, name: () => "Mara", description: () => "mujer de 28 años, lunar sobre el labio.", measures: () => "1,65 m", looks: () => [{ id: "a", name: "Gris", wardrobe: "top gris y leggings grises" }], ...extra });
const gen = { style: "photo", custom: "" };

// Imagen de prueba: ruido en las vistas y franjas lisas donde se pida (en columnas y filas).
function imagen(w, h, lisasX, lisasY = []) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const liso = lisasX.some(([a, b]) => x >= a && x <= b) || lisasY.some(([a, b]) => y >= a && y <= b);
    const v = liso ? 220 : ((x * 37 + y * 5) % 7) * 30;
    data.set([v, v, v, 255], 4 * (y * w + x));
  }
  return { data, width: w, height: h };
}

describe("recorte", () => {
  it("cada plantilla tiene un recuadro por vista y cubren toda la imagen", () => {
    for (const p of Object.values(PLANTILLAS)) {
      const r = recuadros(p);
      expect(r).toHaveLength(p.vistas.length);
      expect(r.reduce((a, c) => a + c.w * c.h, 0)).toBeCloseTo(1);
    }
    expect(recuadros(plantillaLooks(5))).toHaveLength(5);
    expect(recuadros(plantillaLooks(1))).toEqual([{ x: 0, y: 0, w: 1, h: 1 }]);
    // Escenario: arriba a la derecha es «otro ángulo», abajo a la izquierda el detalle.
    expect(recuadros(PLANTILLAS.location)[1]).toMatchObject({ x: 0.5, y: 0 });
  });

  it("encuentra la separación real aunque no esté donde dice la plantilla", () => {
    const l = ajustarLineas(imagen(400, 220, [[176, 184], [240, 250], [330, 336]]), PLANTILLAS.character);
    expect(l.x.map((v) => Math.round(v * 400))).toEqual([181, 246, 334]);
    expect(l.dudosas.x).toEqual([]);
    const lugar = ajustarLineas(imagen(400, 220, [[206, 209]], [[104, 107]]), PLANTILLAS.location);
    expect(lugar.x[0] * 400).toBeCloseTo(208);
    expect(lugar.y[0] * 220).toBeCloseTo(106);
  });

  it("si una figura cruza la línea, la deja en la plantilla y la marca dudosa", () => {
    const l = ajustarLineas(imagen(400, 220, [[176, 184], [330, 336]]), PLANTILLAS.character);
    expect(l.dudosas.x).toEqual([1]);
    expect(l.x[1]).toBe(PLANTILLAS.character.x[1]);
  });

  it("una prenda lisa no pasa por separación: su borde la delata", () => {
    const img = imagen(400, 220, [[0, 399]]);
    for (let y = 60; y < 200; y++) for (let x = 150; x < 172; x++) img.data.set([48, 96, 192, 255], 4 * (y * 400 + x));
    const l = ajustarLineas(img, { x: [0.42], y: [] });
    expect(l.x[0] * 400).toBeGreaterThan(172);
  });

  it("una línea no cruza a sus vecinas", () => {
    expect(moverLinea([0.4, 0.6], 0, 0.9)[0]).toBeCloseTo(0.55);
    expect(moverLinea([0.4, 0.6], 1, 2)[1]).toBeCloseTo(0.95);
  });
});

describe("prompts", () => {
  it("personaje: cuatro vistas, la descripción y la ropa del primer look", () => {
    const p = promptPersonaje(adapter("character"), gen, { conCara: true });
    expect(p).toContain("reference image shows the character's face");
    expect(p).toContain("lunar sobre el labio.\n");
    expect(p).toContain("top gris y leggings grises");
    expect(p).toContain("exactly four views");
    expect(promptPersonaje(adapter("character"), gen)).not.toContain("reference image");
  });

  it("escenario: solo lo descrito y la época del video", () => {
    const p = promptEscenario(adapter("location", { description: () => "valle verde", measures: () => "" }), gen, { era: "la creación" });
    expect(p).toContain("2 × 2");
    expect(p).toContain("Do not add buildings");
    expect(p).toContain("Period and world: la creación");
  });

  it("vestuarios: un look por columna, en maniquí sin cara y con su foto adjunta", () => {
    const p = promptVestuarios([{ ropa: "vestido rojo", medidas: "1,65 m" }, { ropa: "camisa verde", imagen: 1 }, { ropa: "", imagen: 2 }], gen);
    expect(p).toContain("exactly 3 equal vertical columns");
    expect(p).toContain("1. vestido rojo. Sized for a height of 1,65 m.");
    expect(p).toContain("2. camisa verde. Exactly the clothes worn in reference image 1");
    expect(p).toContain("3. The outfit of reference image 2.");
    expect(p).toContain("headless mannequin");
  });
});

describe("costo", () => {
  it("usa 4K si el modelo lo tiene; si no, su mayor calidad", () => {
    expect(calidadCollage("nano-banana", "4k")).toBe("4k");
    expect(calidadCollage("seedream", "4k")).toBe("2k");
    expect(costoCollage("nano-banana", "4k", 1)).toBeCloseTo(0.1233);
    expect(costoSueltas("nano-banana", 3)).toBeCloseTo(0.1674);
    expect(costoSueltas("nano-banana", 2)).toBeLessThan(costoCollage("nano-banana", "4k", 2));
  });

  it("el ejemplo de la propuesta: 2 personajes y 2 escenarios", () => {
    const c = costoReferencias({ personajes: [2, 2], lugares: 2 });
    // El look principal ya sale en el collage del personaje; los otros dos van sueltos porque cuesta menos.
    expect(c).toMatchObject({ collages: 4, solos: 2, fotos: 8 });
    expect(c.sueltas).toBeCloseTo(0.4392);
    expect(c.conCollage).toBeCloseTo(2 * 0.1215 + 2 * 0.054 + 2 * 0.0558);
    expect(costoReferencias({ personajes: [4, 5], lugares: 0 })).toMatchObject({ collages: 3 + 0, solos: 2 });
    expect(costoReferencias({ personajes: [], lugares: 0 })).toMatchObject({ conCollage: 0, sueltas: 0 });
  });

  const proyecto = {
    kind: "narrative", audio: { langs: {} }, refs: { items: [{ name: "Leo", lib: { id: "x" }, photos: [{}] }] },
    plan: { duration: 6, chapters: [{}], cast: [{ id: "P1", name: "Mara" }, { id: "P2", name: "Leo" }], locations: [{ id: "E1", name: "Taller" }],
      cuts: [{ index: 1, duration: 3, castIds: ["P1", "P2"], castLooks: ["Gris", ""] }, { index: 2, duration: 3, castIds: ["P1"], castLooks: ["Gala"] }] },
  };
  const eleccion = { imagen: "nano-banana@2k", video: "magi@1080p", lipsync: "normal:sync3@orig", voces: "rec", texto: { proveedor: "gemini", modelo: "gemini-3.8-flash" } };
  const fila = (extra) => calcularPresupuesto(datosDelPlan(proyecto), { ...eleccion, ...extra }).tareas.find((t) => t.id === "referencias");

  it("entra en el presupuesto, sin contar las fichas de la biblioteca", () => {
    expect(datosDelPlan(proyecto).fichas).toEqual({ personajes: [2], lugares: 1 });
    expect(fila({}).base).toBe(0.23);
    expect(fila({ referencias: "sueltas" }).base).toBe(0.22);
    expect(fila({ referencias: "mine" }).base).toBe(0);
    expect(restaurarPresupuesto({ referencias: "otra" }).referencias).toBe("collage");
  });

  it("un presupuesto ya aprobado no queda como cambiado; cambiar la opción sí", () => {
    const d = datosDelPlan(proyecto);
    const { referencias: _, ...antes } = MARGEN_INICIAL;
    const f = firmaPresupuesto(d, eleccion, antes);
    expect(firmaPresupuesto(d, { ...eleccion, referencias: "collage" }, MARGEN_INICIAL)).toBe(f);
    expect(firmaPresupuesto(d, { ...eleccion, referencias: "sueltas" }, MARGEN_INICIAL)).not.toBe(f);
  });

  it("los gastos de fichas y collages van a Referencias", () => {
    expect(tareaDelGasto({ provider: "wavespeed", purpose: "Collage de Mara · personaje" })).toBe("referencias");
    expect(tareaDelGasto({ provider: "wavespeed", purpose: "Hoja de Mara · perfil" })).toBe("referencias");
    expect(tareaDelGasto({ provider: "wavespeed", purpose: "Imagen del corte 02" })).toBe("imagen");
  });
});

describe("otro ángulo del escenario", () => {
  it("es la segunda foto solo en un contraplano", () => {
    expect(reverseShot({ shot: "Contraplano medio" })).toBe(true);
    expect(reverseShot({ shot: "Plano medio" })).toBe(false);
    const t = sheetTiers("location", sheetTargets({ type: "location" }), [{ index: 1, wanted: [] }, { index: 2, wanted: [], reverse: true }]);
    expect(t.get("reverse")).toEqual({ tier: "script", reason: "Corte 2 · contraplano" });
    expect(t.get("detail").reason).toContain("corte 1");
  });
});

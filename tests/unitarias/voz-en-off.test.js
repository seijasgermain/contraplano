import { describe, expect, test } from "vitest";
import { corteEn, idNuevo, leerParrafos, modoNarracion, palabrasQueCaben, parrafosDesdeCortes, partirTexto, repartirEnCortes, repasar, segundosDeTexto } from "../../src/dominio/voz-en-off.js";
import { insigniasDePasos, lineaDelPaso } from "../../src/pantallas/pasos.js";

const cortes = [
  { index: 1, start: 0, end: 6 },
  { index: 2, start: 6, end: 10 },
  { index: 3, start: 10, end: 14 },
  { index: 4, start: 14, end: 20 },
];
const diez = "uno dos tres cuatro cinco seis siete ocho nueve diez";

describe("modo de narración", () => {
  test("los proyectos de antes son por corte; lo desconocido también", () => {
    expect(modoNarracion(undefined)).toBe("cut");
    expect(modoNarracion("raro")).toBe("cut");
    expect(modoNarracion("continuous")).toBe("continuous");
    expect(modoNarracion("none")).toBe("none");
  });
});

describe("leer párrafos", () => {
  test("deja solo lo válido, sin repetir ids, en orden de entrada y dentro del video", () => {
    const lista = leerParrafos([{ id: "v2", text: "b", at: 9 }, { id: "v1", text: "a", at: 1 }, { id: "v1", text: "otra", at: 3 }, { id: "x", text: "mal" }, null, { id: "v3", text: "c", at: 99 }], 20);
    expect(lista.map((p) => p.id)).toEqual(["v1", "v2", "v3"]);
    expect(lista[2].at).toBe(19.5);
    expect(leerParrafos("no")).toEqual([]);
  });
  test("un id libre", () => {
    expect(idNuevo([{ id: "v1" }, { id: "v3" }])).toBe("v2");
  });
});

describe("tiempos", () => {
  test("segundos por palabras según el idioma", () => {
    expect(segundosDeTexto(diez, "es")).toBe(4);
    expect(segundosDeTexto("", "es")).toBe(0);
  });
  test("el corte de un segundo", () => {
    expect(corteEn(cortes, 7).index).toBe(2);
    expect(corteEn(cortes, 0).index).toBe(1);
  });
  test("palabras que caben dejan un margen", () => {
    expect(palabrasQueCaben(10, "es")).toBe(22);
  });
});

describe("juntar y repartir", () => {
  test("junta la narración por corte y empieza otro párrafo después de quien habla", () => {
    const textos = { 1: "Uno.", 2: "Dos.", 3: "Hola", 4: "Cuatro." };
    const out = parrafosDesdeCortes(cortes, (c) => textos[c.index], (c) => c.index === 3);
    expect(out).toEqual([{ id: "v1", text: "Uno. Dos.", at: 0.2 }, { id: "v2", text: "Cuatro.", at: 14.2 }]);
  });
  test("reparte un párrafo por los cortes que cubre, según el tiempo", () => {
    const out = repartirEnCortes([{ id: "v1", text: diez, at: 4 }], cortes, "es", () => 4);
    expect(out[1]).toBe("uno dos tres cuatro cinco");
    expect(out[2]).toBe("seis siete ocho nueve diez");
  });
});

describe("repasar la voz en off", () => {
  test("cabe cuando no pisa a nadie, no choca y no pasa del final", () => {
    const r = repasar([{ id: "v1", text: diez, at: 0.2 }], cortes, { hablan: (c) => c.index === 3 });
    expect(r.cabe).toBe(true);
    expect(r.voz).toBe(4);
    expect(r.libre).toBe(16);
    expect(r.parrafos[0]).toMatchObject({ desde: 0.2, hasta: 4.2, corte: 1, pisa: [] });
  });
  test("avisa si se pisa con quien habla, con el siguiente o con el final", () => {
    const r = repasar([{ id: "v1", text: diez + " " + diez, at: 4 }, { id: "v2", text: diez, at: 12 }, { id: "v3", text: diez, at: 18 }], cortes, { hablan: (c) => c.index === 3 });
    expect(r.parrafos[0].pisa).toEqual([3]);
    expect(r.parrafos[0].choca).toBeGreaterThan(0);
    expect(r.parrafos[2].pasaDelFinal).toBe(2);
    expect(r.cabe).toBe(false);
    expect(r.problemas).toBe(3);
  });
  test("usa lo que mide el audio si ya existe", () => {
    const r = repasar([{ id: "v1", text: diez, at: 0 }], cortes, { duracion: () => 2.5 });
    expect(r.parrafos[0]).toMatchObject({ largo: 2.5, medido: true });
  });
  test("sin texto no cuenta", () => {
    expect(repasar([{ id: "v1", text: "  ", at: 0 }], cortes).parrafos).toEqual([]);
  });
});

describe("partir un párrafo", () => {
  test("parte cerca de la proporción, en el final de una frase si hay una cerca", () => {
    expect(partirTexto("Uno dos tres. Cuatro cinco seis siete", 0.5)).toEqual(["Uno dos tres.", "Cuatro cinco seis siete"]);
    expect(partirTexto("una", 0.5)).toEqual(["una", ""]);
  });
});

describe("pasos sin narración", () => {
  const base = { musical: false, idea: { missing: 0 }, guion: { plan: true, current: true, approved: true }, reparto: { available: true, pending: 0 }, cortes: { available: true, total: 2, ready: 2 } };
  test("Audio dice «opcional» y no cuenta como paso", () => {
    expect(insigniasDePasos({ ...base, audio: { available: true, done: false, optional: true } }).audio).toEqual({ text: "opcional", tone: "" });
    expect(lineaDelPaso("prompts", false, { total: 2, ready: 2 }, true)).toBe("Paso 4 de 4 · Cortes · 2 de 2 listos");
    expect(lineaDelPaso("prompts", false, { total: 2, ready: 2 }, false)).toBe("Paso 4 de 5 · Cortes · 2 de 2 listos");
    expect(lineaDelPaso("audio", false, { total: 2, ready: 2 }, true)).toBe("Paso 5 de 5 · Audio");
  });
});

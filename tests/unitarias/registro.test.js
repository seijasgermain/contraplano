import { describe, expect, it } from "vitest";
import { anotarAccion, anotarGasto, gastoDeElevenLabs, gastoDeIA, gastoDeWaveSpeed } from "../../src/dominio/registro.js";

describe("historial de acciones", () => {
  it("agrega, recorta el texto y une repeticiones seguidas de menos de 2 minutos", () => {
    const h = [];
    anotarAccion(h, "Guion propuesto", "2026-12-14T10:00:00.000Z");
    anotarAccion(h, "Guion propuesto", "2026-12-14T10:01:00.000Z");
    expect(h).toEqual([{ at: "2026-12-14T10:01:00.000Z", text: "Guion propuesto" }]);
    anotarAccion(h, "Guion propuesto", "2026-12-14T10:04:00.000Z");
    anotarAccion(h, "x".repeat(400), "2026-12-14T10:05:00.000Z");
    expect(h).toHaveLength(3);
    expect(h[2].text).toHaveLength(300);
  });

  it("guarda solo las últimas 500", () => {
    const h = Array.from({ length: 500 }, (_, i) => ({ at: "2026-12-01T00:00:00.000Z", text: "a" + i }));
    anotarAccion(h, "nueva", "2026-12-14T10:00:00.000Z");
    expect(h).toHaveLength(500);
    expect(h[0].text).toBe("a1");
    expect(h.at(-1).text).toBe("nueva");
  });
});

describe("gastos", () => {
  const at = "2026-12-14T10:00:00.000Z";
  it("IA de texto: tokens y precio del modelo", () => {
    const g = gastoDeIA({ provider: "claude", model: "claude-sonnet-5-5", payload: { usage: { input_tokens: 1000000, output_tokens: 100000 } }, purpose: "" }, at);
    expect(g).toEqual({ at, provider: "claude", model: "claude-sonnet-5-5", purpose: "Consulta de IA", input: 1000000, output: 100000, cost: 3, search: false });
    expect(gastoDeIA({ provider: "gemini", model: "x", payload: {} }, at)).toBeNull();
    expect(gastoDeIA({ provider: "openai", model: "desconocido", payload: { usage: { input_tokens: 5 } }, search: 1 }, at)).toMatchObject({ cost: null, search: true });
  });

  it("WaveSpeed y ElevenLabs", () => {
    expect(gastoDeWaveSpeed({ model: "m", purpose: "p", units: 5, unit: "segundos", cost: 0.4000001 }, at)).toEqual({ at, provider: "wavespeed", model: "m", purpose: "p", input: 5, output: 0, cost: 0.4, unit: "segundos" });
    expect(gastoDeElevenLabs({ model: "v", purpose: "p", units: -3.4, unit: "caracteres", credits: 12.6, cost: NaN }, at)).toMatchObject({ input: 0, cost: null, credits: 13 });
    expect(gastoDeElevenLabs({ model: "v", purpose: "p", units: 10.4, unit: "caracteres", credits: 0, cost: 0.1 }, at)).toMatchObject({ input: 10, cost: 0.1, credits: 0 });
  });

  it("la lista se queda con los últimos 500", () => {
    const lista = Array.from({ length: 500 }, (_, i) => ({ i }));
    anotarGasto(lista, { i: 500 });
    expect(lista).toHaveLength(500);
    expect(lista[0].i).toBe(1);
  });
});

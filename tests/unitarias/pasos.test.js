// Insignias de los pasos del rediseño (Idea · Guion · Reparto · Cortes · Audio).
import { describe, expect, it } from "vitest";
import { insigniasDePasos, lineaDelPaso } from "../../src/pantallas/pasos.js";

const base = {
  musical: true,
  idea: { missing: 0 },
  guion: { plan: false, current: false, approved: false },
  reparto: { available: false, pending: 0 },
  cortes: { available: false, total: 0, ready: 0 },
  audio: { available: false, done: false },
};

describe("insigniasDePasos", () => {
  it("al empezar: la idea dice cuánto falta y lo demás va sin insignia", () => {
    const i = insigniasDePasos({ ...base, idea: { missing: 2 } });
    expect(i.idea).toEqual({ text: "2 faltan", tone: "warn" });
    expect(i.guion.text).toBe("");
    expect(i.reparto.text).toBe("");
    expect(i.cortes.text).toBe("");
    expect(i.audio).toBeUndefined();
  });

  it("guion por revisar, aprobado o cambiado después", () => {
    expect(insigniasDePasos({ ...base, guion: { plan: true, current: true, approved: false } }).guion.text).toBe("revisar");
    expect(insigniasDePasos({ ...base, guion: { plan: true, current: true, approved: true } }).guion).toEqual({ text: "✓", tone: "done" });
    expect(insigniasDePasos({ ...base, guion: { plan: true, current: false, approved: true } }).guion.text).toBe("cambió");
  });

  it("reparto y cortes con su dato", () => {
    const i = insigniasDePasos({ ...base, reparto: { available: true, pending: 1 }, cortes: { available: true, total: 8, ready: 2 } });
    expect(i.reparto).toEqual({ text: "1 falta", tone: "warn" });
    expect(i.cortes).toEqual({ text: "2/8", tone: "" });
    expect(insigniasDePasos({ ...base, cortes: { available: true, total: 8, ready: 8 } }).cortes.tone).toBe("done");
  });

  it("el audio solo existe en narrativos", () => {
    expect(insigniasDePasos({ ...base, musical: false, audio: { available: true, done: true } }).audio.text).toBe("✓");
  });
});

describe("lineaDelPaso", () => {
  it("numera según el tipo de proyecto", () => {
    expect(lineaDelPaso("story", true, { total: 0, ready: 0 })).toBe("Paso 1 de 4 · Idea");
    expect(lineaDelPaso("prompts", true, { total: 8, ready: 2 })).toBe("Paso 4 de 4 · Cortes · 2 de 8 listos");
    expect(lineaDelPaso("cast", false, { total: 8, ready: 2 })).toBe("Paso 3 de 5 · Reparto");
    expect(lineaDelPaso("audio", false, { total: 8, ready: 2 })).toBe("Paso 5 de 5 · Audio");
  });
});

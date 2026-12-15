import { describe, expect, it } from "vitest";
import { leerMusicaDelPlan, modoMusica, nombrePieza, piezasPorCorte, promptMusica, textoPieza, tramosContinua, tramosSentimiento } from "../../src/dominio/musica.js";

const cortes = [{ index: 1, start: 0, end: 4 }, { index: 2, start: 4, end: 9 }, { index: 3, start: 9, end: 12 }, { index: 4, start: 12, end: 20 }, { index: 5, start: 20, end: 26 }];

describe("música de fondo", () => {
  it("por corte: los cortes seguidos que comparten música son una pieza; sin música corta la pieza", () => {
    const audio = { 1: { music: "new", musicPrompt: "piano", mood: "nostalgica" }, 2: { music: "follow" }, 3: { music: "none" }, 4: { music: "follow", musicPrompt: "strings", mood: "suspenso" }, 5: { music: "follow" } };
    const piezas = piezasPorCorte(cortes, (i) => audio[i]);
    expect(piezas).toEqual([
      { key: "music:1", desde: 0, hasta: 9, cortes: [1, 2], prompt: "piano", mood: "nostalgica" },
      { key: "music:4", desde: 12, hasta: 26, cortes: [4, 5], prompt: "strings", mood: "suspenso" },
    ]);
    expect(nombrePieza([1, 2])).toBe("musica-cortes-01-02");
    expect(nombrePieza([4])).toBe("musica-corte-04");
    expect(textoPieza([4, 5])).toBe("Cortes 04–05");
  });

  it("sin datos, todo es una sola pieza desde el primer corte", () => {
    expect(piezasPorCorte(cortes, () => undefined).map(p => [p.key, p.desde, p.hasta])).toEqual([["music:1", 0, 26]]);
  });

  it("continua: se calla en los cortes elegidos y junta los vecinos", () => {
    expect(tramosContinua(cortes, [3], 26)).toEqual([{ desde: 0, hasta: 9 }, { desde: 12, hasta: 26 }]);
    expect(tramosContinua(cortes, [1, 2], 26)).toEqual([{ desde: 9, hasta: 26 }]);
    expect(tramosContinua(cortes, [5], 26)).toEqual([{ desde: 0, hasta: 20 }]);
  });

  it("el sentimiento cambia por tramos y va en el prompt con su minuto", () => {
    const tramos = tramosSentimiento(cortes, { 1: "nostalgica", 4: "suspenso", 9: "triste", 2: "otro" }, 80);
    expect(tramos).toEqual([{ corte: 1, desde: 0, hasta: 12, mood: "nostalgica" }, { corte: 4, desde: 12, hasta: 80, mood: "suspenso" }]);
    expect(promptMusica("Soft piano", tramos)).toBe("Soft piano\nMood changes: 0:00 nostalgic, bittersweet; 0:12 suspenseful, building.");
    expect(promptMusica("Strings", [{ desde: 0, mood: "epica" }])).toBe("Strings\nMood: epic, heroic.");
    expect(promptMusica("Strings", [{ desde: 0, mood: "" }])).toBe("Strings");
  });

  it("lee lo guardado sin confiar en ello; los proyectos de antes quedan en continua", () => {
    expect(modoMusica(undefined)).toBe("continuous");
    expect(leerMusicaDelPlan({ musicMode: "cut", silent: [3, 3, "x", 1], moods: { 1: "alegre", 2: "nada" } })).toEqual({ musicMode: "cut", silent: [1, 3], moods: { 1: "alegre" } });
    expect(leerMusicaDelPlan(null)).toEqual({ musicMode: "continuous", silent: [], moods: {} });
  });
});

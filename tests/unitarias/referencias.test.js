import { describe, expect, it } from "vitest";
import { deltaLabel, parsePastedSongs, rankReferences, referenceMatches, tempoDelta } from "../../src/dominio/referencias.js";
import { restoreMusic, safeMusicReference } from "../../src/dominio/proyecto.js";

const ref = (extra) => ({ title: "A", bpm: 140, views: 20000000, youtube: "https://www.youtube.com/watch?v=abcdefghijk", source: "https://tunebat.com/x", ...extra });

describe("referencias por ritmo", () => {
  it("cuenta el tempo de la referencia al pulso de tu canción", () => {
    expect(tempoDelta(138.7, 140)).toEqual({ counted: 138.7, delta: -1.3 });
    expect(tempoDelta(71, 140)).toEqual({ counted: 142, delta: 2 });
    expect(tempoDelta(279, 140)).toEqual({ counted: 139.5, delta: -0.5 });
    expect(tempoDelta(0, 140)).toBeNull();
  });
  it("escribe la diferencia con signo, como el resto de la app", () => {
    expect(deltaLabel(1.3)).toBe("+1.3 BPM");
    expect(deltaLabel(-0.4)).toBe("−0.4 BPM");
    expect(deltaLabel(0)).toBe("mismo BPM");
  });
  it("coincidencias: sí, no o sin dato (nunca porcentajes)", () => {
    expect(referenceMatches({ genre: "Pop", videoType: "Narrativo" }, { genre: "Pop", type: "Interpretación" })).toEqual({ genre: true, type: false });
    expect(referenceMatches({ genre: "Pop" }, { genre: "", type: "Mixto" })).toEqual({ genre: null, type: null });
    expect(referenceMatches({ genre: "Otro" }, { genre: "Otro" }).genre).toBeNull();
  });
  it("ordena por coincidencias y luego por cercanía de tempo", () => {
    const refs = [ref({ title: "lejos", bpm: 143 }), ref({ title: "cerca", bpm: 140.2 }), ref({ title: "pop", bpm: 142, genre: "Pop" })];
    expect(rankReferences(refs, 140, { genre: "Pop" }).map(r => r.title)).toEqual(["pop", "cerca", "lejos"]);
  });
  it("guarda género y tipo solo de las listas de la app, y el porqué recortado", () => {
    const clean = safeMusicReference(ref({ genre: "pop", videoType: "Coreografía", reason: "x".repeat(400) }));
    expect(clean.genre).toBe("Pop");
    expect(clean.videoType).toBeUndefined();
    expect(clean.reason).toHaveLength(240);
  });
  it("al reabrir conserva una referencia contada al doble", () => {
    const music = restoreMusic({ bpm: 140, recommendations: [ref({ bpm: 70.5 })] });
    expect(music.recommendations).toHaveLength(1);
  });
  it("lee lo pegado de Gemini aunque traiga texto alrededor", () => {
    expect(parsePastedSongs('Aquí tienes:\n```json\n{"songs":[{"artist":"A","title":"B","bpm":140}]}\n```').songs).toHaveLength(1);
    expect(parsePastedSongs("nada")).toBeNull();
    expect(parsePastedSongs('{"otra":1}')).toBeNull();
  });
});

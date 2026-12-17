// Audio (src/dominio/audio.js): BPM, secciones de la canción y fragmento para Shorts.
import { describe, expect, it } from "vitest";
import { asBpm, clipAnalysis, countableBpm, normalizeMusicAnalysis, tempoAt, validMusicDuration } from "../../src/dominio/audio.js";

describe("BPM", () => {
  it("asBpm acepta 30–300 y redondea a décimas", () => {
    expect(asBpm("88.04")).toBe(88);
    expect(asBpm(29)).toBe(0);
    expect(asBpm("x")).toBe(0);
  });

  it("countableBpm acepta el tempo, el doble y la mitad", () => {
    expect(countableBpm(90, 88)).toBe(true);
    expect(countableBpm(176, 88)).toBe(true);
    expect(countableBpm(44, 88)).toBe(true);
    expect(countableBpm(120, 88)).toBe(false);
    expect(countableBpm(0, 88)).toBe(false);
  });

  it("tempoAt interpola entre muestras", () => {
    expect(tempoAt([0, 10, 20], 1.5)).toBe(15);
    expect(tempoAt([0, 10], 1)).toBe(0);
  });
});

describe("secciones", () => {
  it("normalizeMusicAnalysis ordena, empieza en 0 y cierra con la duración", () => {
    const out = normalizeMusicAnalysis({ bpm: 88, sections: [{ start: 30, name: "Coro", vocals: true }, { start: 2, name: "Intro" }, { start: 500 }] }, 60);
    expect(out.sections).toEqual([
      { start: 0, end: 30, name: "Intro", type: "intro", energy: "", vocals: false },
      { start: 30, end: 60, name: "Coro", type: "coro", energy: "", vocals: true },
    ]);
    expect(out.bpm).toBe(88);
    expect(normalizeMusicAnalysis({ sections: [] }, 60)).toBeNull();
    expect(validMusicDuration(901)).toBe(false);
  });

  it("clipAnalysis recorta al fragmento y une tramos de menos de 1,5 s", () => {
    const analysis = { bpm: 88, sections: [{ start: 0, end: 10, name: "A", vocals: false }, { start: 10, end: 20, name: "B", vocals: true }, { start: 20, end: 40, name: "C", vocals: false }] };
    const out = clipAnalysis(analysis, { start: 9, end: 24, length: 15 });
    expect(out.sections.map(s => [s.name, s.start, s.end, s.vocals])).toEqual([["B", 0, 11, true], ["C", 11, 15, false]]);
    expect(clipAnalysis(analysis, null)).toBe(analysis);
  });
});

import { describe, expect, it } from "vitest";
import { adaptComposition, applyComposition, beatPhase, cleanComposition, compositionKey, pickSource, snapToBeat } from "../../src/dominio/composicion.js";
import { sectionType } from "../../src/dominio/secciones.js";

const ref = (start, duration, section, extra = {}) => ({ start, duration, section, shot: "Plano " + start, camera: "Fija", action: "Acción " + start, ...extra });
// El coro de la referencia del ejemplo de la propuesta: 4, 2, 2, 8, 3 y 1 beats a 138,7 BPM.
const coro = [ref(10, 1.73, "coro", { sings: "no" }), ref(11.73, 0.87, "coro", { sings: "sí" }), ref(12.6, 0.86, "coro"), ref(13.46, 3.46, "coro", { sings: "sí" }), ref(16.92, 1.3, "coro"), ref(18.22, 0.43, "coro")];
const verso = [ref(0, 3.46, "verso"), ref(3.46, 3.46, "verso")];

describe("tipo de sección", () => {
  it("deduce el tipo del nombre y respeta el que viene de la lista", () => {
    expect(sectionType("", "Estribillo 2")).toBe("coro");
    expect(sectionType("", "Pre-chorus")).toBe("precoro");
    expect(sectionType("puente", "Coro")).toBe("puente");
    expect(sectionType("", "Parte rara")).toBe("");
  });
});

describe("adaptar la composición a tu canción", () => {
  it("el ejemplo de la propuesta: coro de 8,7 s a 140 BPM, el último corte se alarga", () => {
    const { cuts, sections } = adaptComposition({ refCuts: [...verso, ...coro], refBpm: 138.7, bpm: 140, sections: [{ start: 0, end: 8.7, type: "coro", name: "Coro" }] });
    expect(cuts.map(c => c.duration)).toEqual([1.7, 0.9, 0.8, 3.5, 1.2, 0.6]);
    expect(cuts.at(-1).end).toBe(8.7);
    expect(cuts.map(c => c.refIndex)).toEqual([3, 4, 5, 6, 7, 8]);
    expect(cuts[1].sings).toBe("sí");
    expect(sections[0]).toMatchObject({ from: "coro", note: "", count: 6 });
  });
  it("una sección más larga repite la secuencia y la suma da exacta", () => {
    const { cuts } = adaptComposition({ refCuts: verso, refBpm: 120, bpm: 120, sections: [{ start: 0, end: 10, type: "verso" }, { start: 10, end: 17.3, type: "verso" }] });
    const first = cuts.filter(c => c.chapter === 0);
    expect(first.map(c => c.duration)).toEqual([3.5, 3.5, 3]);
    const second = cuts.filter(c => c.chapter === 1);
    expect(second[0].start).toBe(10);
    expect(second.at(-1).end).toBe(17.3);
  });
  it("si la referencia no tiene ese tipo, usa la parte más parecida y lo dice", () => {
    expect(pickSource("puente", new Map([["verso", verso]]), verso)).toMatchObject({ from: "verso", note: "La referencia no tiene puente: usa su verso." });
    expect(pickSource("coro", new Map(), verso).from).toBe("");
  });
  it("con el primer beat conocido, los cortes caen en la rejilla de tu canción", () => {
    expect(snapToBeat(1.0, 120, 0.1)).toBeCloseTo(1.1);
    const { cuts } = adaptComposition({ refCuts: verso, refBpm: 120, bpm: 120, firstBeat: 0.2, sections: [{ start: 0, end: 8, type: "verso" }] });
    expect(cuts[0].end).toBe(3.7);
  });
  it("sin BPM de la referencia no adapta", () => {
    expect(() => adaptComposition({ refCuts: verso, refBpm: 0, bpm: 120, sections: [{ start: 0, end: 8 }] })).toThrow("BPM de la canción del video");
  });
  it("se guarda limpia y su clave cambia si cambian las secciones o el BPM", () => {
    const { cuts } = adaptComposition({ refCuts: coro, refBpm: 138.7, bpm: 140, sections: [{ start: 0, end: 8.7, type: "coro" }] });
    const clean = cleanComposition({ cuts, source: { title: "Ref", bpm: 138.7 }, bpm: 140, key: "k" });
    expect(clean.cuts).toHaveLength(6);
    expect(clean.follow).toBe(true);
    expect(cleanComposition({ cuts: [{ start: 2, end: 1, chapter: 0 }] })).toBeNull();
    expect(compositionKey([{ start: 0, end: 8.7 }], 140)).not.toBe(compositionKey([{ start: 0, end: 9 }], 140));
  });
});

describe("seguir la composición al proponer el guion", () => {
  it("conserva número, duración, plano y cámara; toma de la IA lo que se ve; lipsync donde canta", () => {
    const { cuts } = adaptComposition({ refCuts: coro, refBpm: 138.7, bpm: 140, sections: [{ start: 0, end: 8.7, type: "coro" }] });
    const raw = { title: "x", cuts: [{ chapter: 0, duration: 4, shot: "Otro", camera: "Otra", action: "Belkis canta en la azotea", castIds: ["P1"], lipsync: true }] };
    const out = applyComposition(raw, { cuts });
    expect(out.cuts).toHaveLength(6);
    expect(out.cuts[0]).toMatchObject({ duration: 1.7, shot: "Plano 10", action: "Belkis canta en la azotea", lipsync: false });
    expect(out.cuts[1]).toMatchObject({ lipsync: true, lipsyncByHand: true });
  });
});

describe("primer beat", () => {
  it("encuentra el desfase de una rejilla de golpes", () => {
    const fps = 100, env = new Float32Array(1000);
    for (let t = 23; t < 1000; t += 50) env[t] = 1; // 120 BPM con el primer golpe en 0,23 s
    expect(beatPhase(env, fps, 120)).toBeCloseTo(0.23, 2);
    expect(beatPhase(new Float32Array(100), fps, 120)).toBeNull();
  });
});

describe("beats de cada corte adaptado", () => {
  it("se cuentan al medio beat", async () => {
    const { adaptComposition: adaptar } = await import("../../src/dominio/composicion.js");
    const { cuts } = adaptar({ refCuts: [{ start: 0, duration: 1.7, section: "verso", shot: "x", camera: "y", action: "z" }], refBpm: 120, bpm: 120, sections: [{ start: 0, end: 7, type: "verso" }] });
    expect(cuts.every(c => Number.isInteger(c.beats * 2))).toBe(true);
  });
});

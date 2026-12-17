import { describe, expect, it } from "vitest";
import { analysisPrompt, analysisSchema, beatsOf, placeInRange, recordMarkdown, styleOf, validateAnalysis } from "../../src/dominio/analisis.js";

const corte = (start, duration, extra = {}) => ({ start, duration, shot: "Plano medio", camera: "Fija", action: "Canta", cast: "", wardrobe: "", location: "", speed: "normal", ...extra });

describe("desglose de la referencia por corte", () => {
  it("el esquema de videoclip pide sección, si canta y la boca; el narrativo no", () => {
    const musical = analysisSchema({ music: true }).properties.cuts.items.properties;
    const narrativo = analysisSchema().properties.cuts.items.properties;
    expect(musical).toHaveProperty("sings");
    expect(musical).toHaveProperty("angle");
    expect(narrativo).not.toHaveProperty("sings");
    expect(narrativo).toHaveProperty("focus");
  });
  it("guarda solo valores de las listas y acepta «si» sin tilde", () => {
    const data = validateAnalysis({ cuts: [corte(0, 2, { angle: "Contrapicado", position: "de perfil", sings: "si", mouth: "No se distingue", section: "Coro", focus: "Cantante" })] });
    expect(data.cuts[0]).toMatchObject({ angle: "contrapicado", sings: "sí", mouth: "no se distingue", section: "coro", focus: "Cantante" });
    expect(data.cuts[0].position).toBeUndefined();
  });
  it("los beats los calcula la app, al medio beat", () => {
    expect(beatsOf(1.73, 138.7)).toBe(4);
    expect(beatsOf(1.3, 138.7)).toBe(3);
    expect(beatsOf(0.1, 138.7)).toBe(0.5);
    expect(beatsOf(2, 0)).toBe(0);
  });
  it("tramo: si Gemini contó desde el inicio del tramo, los tiempos se pasan al video completo", () => {
    const data = validateAnalysis({ cuts: [corte(0, 2), corte(2, 3)] });
    const movido = placeInRange(data, { from: 60, to: 66 });
    expect(movido.cuts.map(c => c.start)).toEqual([60, 62]);
    expect(movido.range).toEqual({ from: 60, to: 66 });
    const yaBien = placeInRange(validateAnalysis({ cuts: [corte(60, 2), corte(62, 3)] }), { from: 60, to: 66 });
    expect(yaBien.cuts.map(c => c.start)).toEqual([60, 62]);
  });
  it("estilo de dirección contado sobre los cortes", () => {
    const cuts = [corte(0, 1.73, { sings: "sí" }), corte(1.73, 0.87, { shot: "Primer plano", sings: "no" }), corte(2.6, 3.46, { sings: "sí" })];
    const estilo = styleOf(cuts, 138.7);
    expect(estilo.shots[0]).toEqual({ label: "Plano medio", count: 2 });
    expect(estilo.sings).toEqual({ yes: 2, no: 1 });
    expect(estilo.beats).toEqual({ mean: 4.7, median: 4 });
    expect(styleOf(cuts).beats).toBeNull();
  });
  it("conserva el BPM del video y el tramo; el Markdown trae beats y columnas nuevas solo si existen", () => {
    const data = validateAnalysis({ cuts: [corte(0, 1.73, { sings: "sí", section: "coro" })], songBpm: 138.7, range: { from: 0, to: 10 } });
    expect(data.songBpm).toBe(138.7);
    const md = recordMarkdown({ title: "x", kind: "music", genre: "", format: "", duration: 2, source: { url: "" }, origin: "app", createdAt: "", usedIn: [], tags: [], notes: "", data });
    expect(md).toContain("| Beats |");
    expect(md).toContain("| 4 | coro |");
  });
  it("el prompt de videoclip pide fijarse en los labios y el de tramo da los segundos", () => {
    expect(analysisPrompt({ music: true })).toContain("labios");
    expect(analysisPrompt({ range: { from: 30, to: 60 } })).toContain("del segundo 30 al 60");
    expect(analysisPrompt({ external: true, music: true })).toContain('"sings":"sí"');
  });
});

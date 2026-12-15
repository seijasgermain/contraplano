// Análisis de video guardados en la Biblioteca: lectura segura, ritmo medido, búsqueda y lo que va al guion.
import { describe, expect, it } from "vitest";
import {
  ANALYSIS_SCHEMA, UNSEEN, analysisPrompt, availableParts, clipAnalysisRange, cleanRecord, filterRecords, genreHint, markUsed, newRecord,
  parsePastedAnalysis, recordFileName, recordMarkdown, recordTitle, referencePayload, rhythmOf, sourceKey, suggestRecords, validateAnalysis,
} from "../../src/dominio/analisis.js";

const ID = "0123456789abcdef";
const corte = (start, duration, extra = {}) => ({ start, duration, shot: "Plano general", camera: "Fija", action: "Camina", cast: "", wardrobe: "", location: "", speed: "normal", ...extra });
const completo = () => ({
  pattern: "Planos largos y un susto rápido",
  suggestion: { title: "Corto de terror", kind: "narrative", genre: "terror", format: "16:9" },
  cuts: [corte(0, 10), corte(10, 20), corte(30, 1), corte(31, 1), corte(32, 8)],
  scenes: [{ start: 0, end: 30, title: "Casa en calma", location: "Sala" }, { start: 30, end: 40, title: "Susto", location: "Pasillo" }],
  arc: [{ start: 0, beat: "Presentación", note: "calma" }, { start: 30, beat: "Clímax", note: "susto" }],
  palette: [{ start: 0, end: 40, colors: ["#1B2433", "rojo", "#c9a46a"], light: "Noche azul" }],
  sound: [{ start: 2, end: 4, kind: "diálogo", who: "Voz 1", text: "¿Hola?" }, { start: 30, end: 31, kind: "inventado", who: "", text: "" }],
  devices: [{ name: "Plano fijo largo antes del susto", how: "20 s sin cortar", start: 10 }],
});

describe("validateAnalysis", () => {
  it("limpia lo que llega: colores no hexadecimales fuera, tipos de sonido desconocidos a música, género de la lista", () => {
    const data = validateAnalysis(completo());
    expect(data.suggestion).toEqual({ title: "Corto de terror", kind: "narrative", genre: "Terror", format: "16:9" });
    expect(data.palette[0].colors).toEqual(["#1b2433", "#c9a46a"]);
    expect(data.sound[1].kind).toBe("música");
    expect(data.cuts).toHaveLength(5);
  });

  it("acepta el formato antiguo (solo pattern y cuts) y rellena con «No se distingue» sin inventar", () => {
    const data = validateAnalysis({ cuts: [{ start: 3, duration: 2 }] });
    expect(data.pattern).toBe(UNSEEN);
    expect(data.cuts[0]).toMatchObject({ start: 3, duration: 2, shot: UNSEEN, action: UNSEEN });
    expect(data.scenes).toEqual([]);
    expect(data.suggestion.kind).toBe("");
  });

  it("sin cortes válidos no es un análisis", () => {
    expect(() => validateAnalysis({ cuts: [{ start: -1, duration: 2 }] })).toThrow();
  });

  it("el esquema pide todas las partes y el prompt de afuera trae la forma exacta", () => {
    expect(Object.keys(ANALYSIS_SCHEMA.properties)).toEqual(["pattern", "suggestion", "cuts", "scenes", "arc", "palette", "sound", "devices"]);
    expect(analysisPrompt()).not.toContain('"cuts":[');
    expect(analysisPrompt({ external: true })).toContain('"cuts":[');
    expect(analysisPrompt()).toContain(UNSEEN);
  });
});

describe("parsePastedAnalysis", () => {
  it("lee el JSON aunque venga entre ``` y con texto alrededor", () => {
    const pegado = "Aquí está:\n```json\n" + JSON.stringify(completo()) + "\n```\nSaludos";
    expect(parsePastedAnalysis(pegado).cuts).toHaveLength(5);
  });
  it("una tabla en texto no es JSON: null (se guarda como texto)", () => {
    expect(parsePastedAnalysis("Inicio | Duración\n0 | 3")).toBeNull();
  });
});

describe("rhythmOf", () => {
  it("lo mide la app desde los tiempos", () => {
    const ritmo = rhythmOf(validateAnalysis(completo()).cuts, 4);
    expect(ritmo).toMatchObject({ count: 5, seconds: 40, perMinute: 7.5, mean: 8, median: 8, shortest: 1, longest: 20 });
    expect(ritmo.bars).toEqual([0.33, 0.33, 0, 1]);
  });
});

describe("sourceKey", () => {
  it("reconoce el mismo video de YouTube o de Drive escrito de otra forma", () => {
    expect(sourceKey("https://youtu.be/dQw4w9WgXcQ?t=3")).toBe("yt:dQw4w9WgXcQ");
    expect(sourceKey("https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=x")).toBe("yt:dQw4w9WgXcQ");
    expect(sourceKey("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("yt:dQw4w9WgXcQ");
    expect(sourceKey("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view")).toBe("drive:1AbCdEfGhIjKlMnOp");
    expect(sourceKey("https://example.com/v.mp4#t=2")).toBe("https://example.com/v.mp4");
    expect(sourceKey("")).toBe("");
  });
});

describe("fichas", () => {
  const ahora = "2026-12-15T00:50:00.000Z";
  it("una ficha nueva toma el tipo y el género que sugiere la IA y queda guardable", () => {
    const ficha = newRecord({ id: ID, data: validateAnalysis(completo()), url: "https://youtu.be/dQw4w9WgXcQ", now: ahora, model: "gemini-x", used: { id: "aaaaaaaaaaaaaaaa", title: "Mi corto", at: ahora } });
    expect(ficha).toMatchObject({ kind: "narrative", genre: "Terror", format: "16:9", duration: 40, origin: "app", suggested: { kind: "narrative", genre: "Terror" } });
    expect(ficha.source.key).toBe("yt:dQw4w9WgXcQ");
    expect(cleanRecord(JSON.parse(JSON.stringify(ficha)))).toEqual(ficha);
    expect(recordFileName(ficha)).toBe("Corto de terror · 2026-12-15.json");
  });

  it("un texto pegado sin sugerencia toma el tipo del proyecto y queda sin género", () => {
    const ficha = newRecord({ id: ID, text: "Inicio | Plano", origin: "tabla", projectKind: "music", now: ahora });
    expect(ficha).toMatchObject({ kind: "music", genre: "", data: null, text: "Inicio | Plano" });
    expect(recordTitle(ficha)).toBe("Análisis del 15-12");
  });

  it("descarta fichas rotas", () => {
    expect(cleanRecord({ id: "x", text: "a" })).toBeNull();
    expect(cleanRecord({ id: ID })).toBeNull();
  });

  it("anota en qué proyectos se usó, sin repetir", () => {
    const ficha = newRecord({ id: ID, text: "x", now: ahora });
    expect(markUsed(ficha, { id: "aaaaaaaaaaaaaaaa", title: "Uno" }, ahora)).toBe(true);
    expect(markUsed(ficha, { id: "aaaaaaaaaaaaaaaa", title: "Uno" }, ahora)).toBe(false);
    expect(ficha.usedIn).toHaveLength(1);
  });

  it("el Markdown nombra la marca de cada parte", () => {
    const md = recordMarkdown(newRecord({ id: ID, data: validateAnalysis(completo()), now: ahora }));
    expect(md).toContain("## Ritmo (medido por la app)");
    expect(md).toContain("## Arco de la historia (inferido por la ia)");
    expect(md).toContain("| 0:00 | 10 s | Plano general |");
  });
});

describe("buscar y sugerir", () => {
  const ficha = (id, kind, genre, updatedAt, title = "") => ({ ...newRecord({ id, text: "x", now: updatedAt }), kind, genre, title, updatedAt });
  const fichas = [
    ficha("1111111111111111", "narrative", "Terror", "2026-12-10T00:00:00Z", "Short de terror"),
    ficha("2222222222222222", "narrative", "Drama", "2026-12-14T00:00:00Z", "Drama en la playa"),
    ficha("3333333333333333", "music", "Pop", "2026-12-13T00:00:00Z", "Videoclip pop"),
    ficha("4444444444444444", "narrative", "", "2026-12-12T00:00:00Z", "Viejo"),
  ];

  it("filtra por tipo, género, sin clasificar y palabras", () => {
    expect(filterRecords(fichas, { kind: "narrative" }).map(r => r.title)).toEqual(["Drama en la playa", "Viejo", "Short de terror"]);
    expect(filterRecords(fichas, { kind: "narrative", genre: "Terror" }).map(r => r.title)).toEqual(["Short de terror"]);
    expect(filterRecords(fichas, { kind: "unclassified" }).map(r => r.title)).toEqual(["Viejo"]);
    expect(filterRecords(fichas, { words: "playa" }).map(r => r.title)).toEqual(["Drama en la playa"]);
  });

  it("en un proyecto de terror sugiere primero los de terror, y nunca otro tipo", () => {
    const genero = genreHint({ kind: "narrative", story: "Una historia de TERROR en un pasillo" });
    expect(genero).toBe("Terror");
    expect(suggestRecords(fichas, { kind: "narrative", genre: genero }).map(r => r.title)).toEqual(["Short de terror", "Drama en la playa", "Viejo"]);
    expect(suggestRecords(fichas, { kind: "music", genre: genreHint({ kind: "music", artistGenre: "Pop" }) }).map(r => r.title)).toEqual(["Videoclip pop"]);
  });
});

describe("lo que va al guion", () => {
  const data = validateAnalysis(completo());

  it("un análisis antiguo sin elección manda guía, ritmo y cortes como antes", () => {
    const antiguo = validateAnalysis({ pattern: "p", cuts: [corte(0, 2)] });
    const enviado = referencePayload({ kind: "analysis", data: antiguo });
    expect(enviado.guiaDeMontaje).toBe("p");
    expect(enviado.cuts).toHaveLength(1);
    expect(enviado.nota).toBeUndefined();
  });

  it("solo las partes elegidas, con lo inferido nombrado como tal", () => {
    const enviado = referencePayload({ kind: "analysis", data, use: { parts: ["escenas", "paleta"] } });
    expect(Object.keys(enviado)).toEqual(["escenasVistas", "arcoInferido", "paletaAproximada", "nota"]);
  });

  it("un tramo recorta y pone los tiempos desde cero", () => {
    const tramo = clipAnalysisRange(data, 29, 33);
    expect(tramo.cuts.map(c => [c.start, c.duration])).toEqual([[0, 1], [1, 1], [2, 1], [3, 1]]);
    expect(tramo.arc.map(a => a.start)).toEqual([1]);
    expect(tramo.devices).toEqual([]);
  });

  it("solo ofrece las partes que el análisis tiene", () => {
    expect(availableParts(validateAnalysis({ cuts: [corte(0, 1)] }))).toEqual(["ritmo"]);
    expect(availableParts(data)).toEqual(["ritmo", "escenas", "recursos", "paleta", "sonido"]);
  });

  it("suma la parte elegida de otro análisis, también a una tabla pegada", () => {
    const extra = { title: "Short", parts: ["paleta"], data };
    expect(referencePayload({ kind: "analysis", data, use: { parts: ["ritmo"] }, extra }).otroAnalisis).toMatchObject({ titulo: "Short", paletaAproximada: data.palette });
    expect(referencePayload({ kind: "imported", text: "tabla", extra })).toMatchObject({ tablaDeCortes: "tabla", otroAnalisis: { titulo: "Short" } });
    expect(referencePayload({ kind: "imported", text: "tabla" })).toBe("tabla");
  });
});

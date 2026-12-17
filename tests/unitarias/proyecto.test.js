// Modelo del proyecto (src/dominio/proyecto.js): lo guardado siempre vuelve a abrir, y lo inválido se descarta sin romper.
import { describe, expect, it } from "vitest";
import { SENTIMIENTOS } from "../../src/dominio/musica.js";
import {
  normalizeFormat, parseVideoURL, planKeyOf, restoreArtist, restoreCutPins, restoreCutTimes, restorePromptLog, restoreRefs, restoreStyle,
  STYLE_TONES, TONE_GUIDES, toneGuides, toneMoods, validEdgeUnits, validatePlan, validateReference,
} from "../../src/dominio/proyecto.js";

const AT = "2026-12-13T10:00:00.000Z";
const iaPlan = (extra = {}) => ({
  title: "T", summary: "S", visual: "V",
  chapters: [{ title: "Azotea", story: "Llega" }, { title: "Mercado", story: "Compra" }],
  cuts: [
    { chapter: 0, shot: "Plano general", camera: "Fija", action: "Lucía mira", cast: "Lucía", duration: 2 },
    { chapter: 0, shot: "Primer plano", camera: "Mano", action: "Sonríe", cast: "Lucía", duration: 3 },
    { chapter: 1, shot: "Detalle", camera: "Fija", action: "Fruta", location: "Mercado central", duration: 5 },
  ],
  cast: [{ name: "Lucía", newLooks: [{ name: "Noche", wardrobe: "vestido" }, { name: "noche", wardrobe: "otro" }] }],
  locations: [{ name: "Mercado central" }],
  ...extra,
});

describe("validatePlan", () => {
  it("arma cortes con tiempos exactos y deduce personajes y lugares por nombre", () => {
    const plan = validatePlan(iaPlan(), 10, "16:9", 3);
    expect(plan.cuts.map(c => [c.index, c.start, c.end])).toEqual([[1, 0, 2], [2, 2, 5], [3, 5, 10]]);
    expect(plan.cuts[0].castIds).toEqual(["P1"]);
    expect(plan.cuts[2].locationId).toBe("E1");
    expect(plan.cast[0].newLooks).toEqual([{ name: "Noche", wardrobe: "vestido" }]);
    expect(plan.revision).toBe(3);
  });

  it("rechaza escenas desordenadas o sin cortes", () => {
    const raw = iaPlan();
    raw.cuts[2].chapter = 0;
    expect(() => validatePlan(raw, 10, "16:9", 0)).toThrow(/sin cortes/);
    const desordenado = iaPlan();
    desordenado.cuts[0].chapter = 1;
    expect(() => validatePlan(desordenado, 10, "16:9", 0)).toThrow(/desordenó/);
  });

  it("lipsync elegido a mano vale aunque la sección no tenga voz", () => {
    const music = { sections: [{ start: 0, end: 5, vocals: false }, { start: 5, end: 10, vocals: true }] };
    const raw = iaPlan();
    raw.cuts[0].lipsync = true;
    raw.cuts[1].lipsync = true;
    raw.cuts[1].lipsyncByHand = true;
    raw.cuts[2].lipsync = true;
    const plan = validatePlan(raw, 10, "9:16", 0, music);
    expect(plan.cuts.map(c => c.lipsync)).toEqual([false, true, true]);
    expect(plan.cuts[1].lipsyncByHand).toBe(true);
    expect(plan.music).toBe(music);
  });

  it("con música exige una escena por sección", () => {
    expect(() => validatePlan(iaPlan(), 10, "9:16", 0, { sections: [{ start: 0, end: 10 }] })).toThrow(/sección/);
  });
});

describe("restaurar lo guardado", () => {
  it("restorePromptLog conserva estados, notas y archivos válidos (con dur, lead y copia entera)", () => {
    const log = restorePromptLog({
      "3:image": { status: "used", hash: "abc", usedAt: AT, files: [{ file: "corte-03.png", at: AT, drive: "x_1", dur: 5.123, lead: -1, full: "c.mp4", fullDur: 1000 }] },
      "4:animation": { status: "raro" },
      "malo": { status: "used" },
      "5:image": { status: "", note: " revisar " },
    });
    expect(Object.keys(log)).toEqual(["3:image", "5:image"]);
    expect(log["3:image"].files[0]).toEqual({ file: "corte-03.png", where: "", model: "", at: AT, drive: "x_1", dur: 5.12, lead: -1, full: "c.mp4" });
    expect(log["5:image"].note).toBe(" revisar ");
    expect(restorePromptLog(null)).toEqual({});
    expect(restorePromptLog([])).toEqual({});
  });

  it("restoreRefs filtra códigos, looks y fotos, y asegura un look por personaje", () => {
    const refs = restoreRefs({
      rev: 2,
      items: [
        { id: "P1", type: "character", name: "Lucía", looks: [], photos: [{ id: "0123456789ab", role: "face", mime: "image/png", at: AT }, { id: "malo", role: "face" }] },
        { id: "E1", type: "character" },
        { id: "E1", type: "location", name: "Azotea" },
      ],
      cuts: { 1: { chars: [{ id: "P1", look: "a" }, { id: "P1" }, { id: "P9" }], location: "E1", objects: ["O1"] }, x: {} },
    });
    expect(refs.items.map(i => i.id)).toEqual(["P1", "E1"]);
    expect(refs.items[0].looks).toEqual([{ id: "a", name: "Look A", wardrobe: "" }]);
    expect(refs.items[0].photos.map(p => p.id)).toEqual(["0123456789ab"]);
    expect(refs.cuts).toEqual({ 1: { chars: [{ id: "P1", look: "a" }], location: "E1", objects: [] } });
    expect(refs.rev).toBe(2);
  });

  it("estilo y artista solo aceptan opciones conocidas", () => {
    expect(restoreStyle({ visual: "Anime", palette: "Inventada", tones: ["Épico", "x"] })).toMatchObject({ visual: "Anime", palette: "" });
    expect(restoreArtist(null).song).toBe("");
  });

  it("cada tono tiene guía y sus sentimientos de música existen", () => {
    expect(STYLE_TONES).toHaveLength(16);
    for (const tone of STYLE_TONES) {
      expect(TONE_GUIDES[tone]?.[0]).toBeTruthy();
      for (const mood of TONE_GUIDES[tone][1]) expect(Object.hasOwn(SENTIMIENTOS, mood)).toBe(true);
    }
    expect(Object.keys(TONE_GUIDES)).toEqual(STYLE_TONES);
  });

  it("los tonos nuevos se guardan, hasta 2, y dan guía y sentimientos sin repetir", () => {
    expect(restoreStyle({ tones: ["Enérgico", "Intenso", "Crudo"] }).tones).toEqual(["Enérgico", "Intenso"]);
    expect(toneGuides(["Enérgico", "x"])).toEqual(["Enérgico: cortes más cortos y seguidos, cámara en movimiento, acción física"]);
    expect(toneMoods(["Intenso", "Épico"])).toEqual(["epica", "tension"]);
    expect(toneMoods(["Crudo"])).toEqual([]);
  });

  it("formatos viejos 19:6 y 6:19 se corrigen", () => {
    expect(normalizeFormat("19:6")).toBe("16:9");
    expect(normalizeFormat("6:19")).toBe("9:16");
    expect(normalizeFormat("1:1")).toBe("1:1");
  });
});

describe("tiempos de la línea de cortes", () => {
  const plan = { revision: 1, music: {}, cuts: [{ chapter: 0, shot: "a", end: 2 }, { chapter: 0, shot: "b", end: 5 }, { chapter: 1, shot: "c", end: 10 }] };

  it("la clave cambia si cambia la propuesta", () => {
    expect(planKeyOf(plan)).toBe(planKeyOf(structuredClone(plan)));
    expect(planKeyOf({ ...plan, revision: 2 })).not.toBe(planKeyOf(plan));
  });

  it("validEdgeUnits exige puntos crecientes dentro del video", () => {
    expect(validEdgeUnits([20, 50], plan)).toBe(true);
    expect(validEdgeUnits([50, 20], plan)).toBe(false);
    expect(validEdgeUnits([20, 100], plan)).toBe(false);
    expect(validEdgeUnits([20], plan)).toBe(false);
  });

  it("versiones y cortes fijos solo valen para la misma propuesta", () => {
    const key = planKeyOf(plan);
    const versions = Array.from({ length: 15 }, (_, i) => ({ at: AT, edges: [20 + (i % 5), 50] }));
    versions[3].original = true;
    const out = restoreCutTimes({ key, versions }, plan);
    expect(out.versions).toHaveLength(10);
    expect(out.versions[0].original).toBe(true);
    expect(restoreCutTimes({ key: "otra", versions }, plan)).toBeNull();
    expect(restoreCutPins({ key, cuts: [3, 1, 1, 9] }, plan)).toEqual({ key, cuts: [1, 3] });
    expect(restoreCutPins({ key, cuts: [] }, plan)).toBeNull();
  });
});

describe("referencias de video", () => {
  it("parseVideoURL acepta YouTube y mp4/webm públicos", () => {
    expect(parseVideoURL("https://youtu.be/abcdefghijk")).toEqual({ fileUri: "https://www.youtube.com/watch?v=abcdefghijk" });
    expect(parseVideoURL("https://www.youtube.com/shorts/abcdefghijk").fileUri).toContain("abcdefghijk");
    expect(parseVideoURL("https://x.com/v.mp4#t=3")).toEqual({ fileUri: "https://x.com/v.mp4", mimeType: "video/mp4" });
    expect(() => parseVideoURL("http://x.com/v.mp4")).toThrow(/https/);
    expect(() => parseVideoURL("https://x.com/v.mov")).toThrow();
  });

  it("validateReference ordena los cortes por tiempo", () => {
    const ref = validateReference({ pattern: "p", cuts: [{ start: 5, duration: 1, shot: "b", action: "x" }, { start: 0, duration: 5, shot: "a", action: "y" }] });
    expect(ref.cuts.map(c => c.shot)).toEqual(["a", "b"]);
    expect(() => validateReference({ pattern: "p", cuts: [{ start: -1, duration: 1, shot: "a", action: "x" }] })).toThrow(/tiempos/);
  });
});

// Guion para leer fuera de la app (src/dominio/guion.js): tiempos exactos, looks por corte, audio y prompts opcionales.
import { describe, expect, it } from "vitest";
import { guionMarkdown } from "../../src/dominio/guion.js";

const proyecto = () => ({
  name: "A las 8 no contesto", revision: 3, approved: true,
  style: { visual: "Realista cinematográfico", other: "", tones: ["Íntimo", "Nostálgico"], palette: "Cálida", era: "", refs: "", avoid: "neón" },
  plan: {
    title: "Ocho en punto", summary: "Una llamada que no llega.", visual: "Luz de tarde.", format: "9:16", duration: 7.5, revision: 3,
    chapters: [{ title: "Espera", story: "Ana mira el teléfono.", audio: "" }, { title: "Salida", story: "Ana se va.", audio: "" }],
    cast: [{ id: "P1", name: "Ana", look: "30 años", wardrobe: "abrigo gris", measures: "1,62 m" }],
    locations: [{ id: "E1", name: "Cocina", description: "pequeña", measures: "" }],
    cuts: [
      { index: 1, chapter: 0, start: 0, end: 2.4, duration: 2.4, shot: "Primer plano", camera: "Fija", action: "Mira el reloj", speed: "Normal", cast: "Ana", wardrobe: "", location: "Cocina", dialogue: "", lipsync: false, castIds: ["P1"], castLooks: ["Principal"], locationId: "E1" },
      { index: 2, chapter: 1, start: 2.4, end: 7.5, duration: 5.1, shot: "Plano general", camera: "Travelling", action: "Sale", speed: "Lenta", cast: "Ana", wardrobe: "Noche", location: "", dialogue: "", lipsync: false, castIds: ["P1"], castLooks: ["Noche"], locationId: "" },
    ],
  },
  audio: {
    narration: "cut", langs: { es: { mode: "eleven" }, en: { mode: "off" } }, voiceover: { es: [], en: [] },
    lines: { "2": [{ id: "l1", who: "P1", text: "Ya no espero.", how: { emocion: "calma" } }] },
    plan: { revision: 3, soundtrack: "piano suave", musicMode: "cut", cuts: [
      { index: 1, es: "Siempre a las ocho.", en: "Always at eight.", sfx: "tic tac", loop: true, music: "new", musicPrompt: "piano", mood: "nostalgica" },
      { index: 2, es: "", en: "", sfx: "", music: "follow", musicPrompt: "", mood: "" },
    ] },
  },
});

describe("guionMarkdown", () => {
  it("lleva los tiempos exactos de cada corte y de cada escena", () => {
    const md = guionMarkdown(proyecto());
    expect(md).toContain("# Ocho en punto");
    expect(md).toContain("- Duración · 00:07.5 · 2 cortes");
    expect(md).toContain("## Escena 1 · Espera · 00:00–00:02.4");
    expect(md).toContain("### Corte 2 · 00:02.4–00:07.5 · Plano general");
    expect(md).toMatch(/\*\*Duración\*\* · 5[,.]1 s/);
    expect(md).toContain("- Tono · Íntimo, Nostálgico");
    expect(md).toContain("- Ana (P1) · 30 años · Estatura 1,62 m · abrigo gris");
  });

  it("sin fichas usa el look que dice la propuesta; con fichas, el que usa la app", () => {
    expect(guionMarkdown(proyecto())).toContain("**Looks** · Ana (P1) · look Noche");
    const md = guionMarkdown(proyecto(), { fichas: { 1: { personajes: [{ nombre: "Ana", codigo: "P1", look: "Look A" }], escenario: "Cocina" }, 2: { personajes: [{ nombre: "Ana", codigo: "P1", look: "" }], escenario: "" } } });
    expect(md).toContain("**Looks** · Ana (P1) · look Look A");
    expect(md).toContain("**Looks** · Ana (P1) · look sin elegir");
  });

  it("el audio y los prompts solo van si se piden", () => {
    const base = guionMarkdown(proyecto());
    expect(base).not.toContain("Narración");
    expect(base).not.toContain("Prompt de");
    const md = guionMarkdown(proyecto(), { audio: true, prompts: true, prompt: (cut, kind) => ({ texto: kind + " " + cut.index, estado: cut.index === 1 ? "used" : "pending" }) });
    expect(md).toContain("- Música · Por corte");
    expect(md).toContain("**Música** · Música nueva · piano");
    expect(md).toContain("**Sentimiento** · Nostálgica");
    expect(md).toContain("**Narración (ES)** · Siempre a las ocho.");
    expect(md).not.toContain("Always at eight.");
    expect(md).toContain("**Efectos** · tic tac (en bucle)");
    expect(md).toContain("**Línea** · Ana (con calma): Ya no espero.");
    expect(md).toContain("**Prompt de imagen** · Usado\n\nimage 1");
    expect(md).toContain("**Prompt de video** · Pendiente\n\nanimation 2");
  });

  it("avisa si el guion es de una versión anterior", () => {
    const p = proyecto();
    p.revision = 4;
    expect(guionMarkdown(p)).toContain("- Estado · Propuesta anterior");
  });
});

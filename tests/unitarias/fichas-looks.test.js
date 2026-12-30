// Fichas y looks (src/dominio/fichas.js y vestuario.js): prompts para crear fotos y propuestas de look.
import { describe, expect, it } from "vitest";
import { refHasPhoto, refPhotoKey, sheetPrompt, sheetScale, sheetTargets, sheetTextPrompt } from "../../src/dominio/fichas.js";
import { lookSpans, lookSwaps, scriptWardrobe, suggestedLookName, suggestedLookWardrobe, wardrobeCheck } from "../../src/dominio/vestuario.js";

const persona = (extra = {}) => ({
  type: "character",
  looks: () => [{ id: "a", name: "Look A", wardrobe: "vestido rojo largo" }, { id: "b", name: "Noche", wardrobe: "top negro y leggings grises" }],
  description: () => "mujer de 30 años, pelo rizado",
  measures: () => "1,65 m",
  ...extra,
});
const foto = { style: "photo" };

describe("fotos de la ficha", () => {
  it("un personaje pide cara, un cuerpo por look, ángulos y expresiones", () => {
    const targets = sheetTargets(persona());
    expect(targets[0].key).toBe("face");
    expect(targets.filter(t => t.role === "body").map(t => t.key)).toEqual(["body-a", "body-b"]);
    expect(sheetTargets({ type: "location" }).map(t => t.role)).toEqual(["view", "detail", "aerial", "reverse"]);
  });

  it("la estatura va en el cuerpo pero no en la cara", () => {
    expect(sheetScale(persona(), { role: "body" })).toBe("Height: 1,65 m. Realistic body proportions for this height.");
    expect(sheetScale(persona(), { role: "face" })).toBe("");
    expect(sheetScale({ type: "object", measures: () => "" })).toBe("");
  });

  it("el cuerpo entero lleva la ropa de su look; con foto de ropa, solo la ropa de esa foto", () => {
    expect(sheetPrompt(persona(), foto, { role: "body", look: "b" })).toContain("Outfit: top negro y leggings grises.");
    const conRopa = sheetPrompt(persona(), foto, { role: "body", look: "a", outfit: true });
    expect(conRopa).toMatch(/second reference image shows the outfit/);
    expect(conRopa).toContain("(vestido rojo largo)");
    expect(sheetPrompt(persona(), { style: "custom", custom: "acuarela" }, { role: "face" })).toContain("Style: acuarela");
  });

  it("lugar y objeto sin personas", () => {
    const lugar = { type: "location", description: () => "azotea en Barranco", measures: () => "" };
    expect(sheetTextPrompt(lugar, foto)).toMatch(/No people/);
    expect(sheetTextPrompt(persona(), foto)).toContain("Outfit: vestido rojo largo.");
  });

  it("lugar sin construcciones inventadas y con la época del estilo", () => {
    const cielo = { type: "location", description: () => "cielo abierto sobre un llano", measures: () => "horizonte a 20 km" };
    const texto = sheetTextPrompt(cielo, foto, "la creación, antes de los humanos");
    expect(texto).not.toMatch(/doors|windows|architecture/);
    expect(texto).toMatch(/Show only what the location description names/);
    expect(texto).toContain("Period and world: la creación, antes de los humanos.");
    expect(sheetTextPrompt(cielo, foto)).not.toMatch(/Period and world/);
    const vista = sheetPrompt(cielo, foto, { role: "aerial" }, "la creación");
    expect(vista).toMatch(/Do not add buildings/);
    expect(vista).toContain("Period and world: la creación.");
  });

  it("qué foto corresponde a cada referencia", () => {
    const item = { id: "P1", photos: [{ role: "face" }, { role: "body", look: "b" }] };
    expect(refPhotoKey({ kind: "body", item })).toBe("P1:look");
    expect(refPhotoKey({ kind: "face", item })).toBe("P1");
    expect(refHasPhoto("P1:look", { item, look: { id: "b" } })).toBe(true);
    expect(refHasPhoto("P1:look", { item, look: { id: "a" } })).toBe(false);
    expect(refHasPhoto("P1", { item, what: "persona" })).toBe(true);
  });
});

describe("looks", () => {
  const item = { id: "P1", name: "Lucía", looks: [{ id: "a", name: "Look A", wardrobe: "top negro y leggings grises" }, { id: "b", name: "Gala", wardrobe: "vestido gris de satén" }] };
  const palette = new Map([["P1:look", { item, look: item.looks[0] }]]);

  it("si otro look ya lleva lo que pide el prompt, propone cambiar de look", () => {
    const check = wardrobeCheck("She wears a grey satin dress", [], palette, "P1:look");
    expect(check.conflict).toBe(true);
    expect(lookSwaps(check).map(l => l.id)).toEqual(["b"]);
    expect(suggestedLookName(item, "vestido gris de satén", check.extra)).toMatch(/^Vestido/);
    expect(suggestedLookWardrobe({ wardrobe: "" }, check)).toMatch(/dress/);
  });

  it("si el prompt no nombra la ropa pero el guion pide otra prenda, pregunta antes", () => {
    const check = wardrobeCheck("Close-up of her hands", [], palette, "P1:look");
    expect(check.missing).toBe(true);
    const fromScript = scriptWardrobe({ wardrobe: "vestido largo" }, check, palette);
    expect(fromScript).toMatchObject({ fromScript: true, conflict: true, missing: false });
    expect(scriptWardrobe({ wardrobe: "" }, check, palette)).toBe(check);
  });

  it("marca en el prompt la ropa del look y el lugar", () => {
    const pal = new Map([["P1:look", { item, look: item.looks[0] }], ["E1", { what: "escenario", item: { name: "Azotea Barranco", description: "terraza" } }]]);
    const text = "A woman in a black top on a rooftop in Barranco";
    const spans = lookSpans({}, text, pal).map(s => [text.slice(s.start, s.end), s.key]);
    expect(spans).toContainEqual(["black top", "P1:look"]);
    expect(spans.some(([, key]) => key === "E1")).toBe(true);
  });
});

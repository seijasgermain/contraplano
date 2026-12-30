// Ficha más simple (aprobada el 20-dic-2026): qué fotos son necesarias, cuáles pide el guion y cuáles quedan a pedido,
// y el texto para hacer una foto por mi cuenta. Reglas puras de src/dominio/fichas.js.
import { describe, expect, it } from "vitest";
import { aerialShot, cutsLabel, sheetOwnText, sheetTargets, sheetTiers, sheetWanted } from "../../src/dominio/fichas.js";

const persona = {
  type: "character",
  looks: () => [{ id: "a", name: "Look A", wardrobe: "vestido rojo" }, { id: "b", name: "Noche", wardrobe: "top negro" }],
  description: () => "mujer de 30 años",
};
const lugar = { type: "location" };
const uso = (index, extra = {}) => ({ index, look: "a", wanted: [], aerial: false, ...extra });
const tiers = (adapter, uses) => Object.fromEntries([...sheetTiers(adapter.type, sheetTargets(adapter), uses)].map(([key, value]) => [key, value.tier]));

describe("qué pide cada corte", () => {
  it("el ángulo o la expresión que dice el corte, la expresión primero en primeros planos", () => {
    expect(sheetWanted({ shot: "Plano general", action: "camina de espaldas" })).toEqual(["angle-back"]);
    expect(sheetWanted({ shot: "Primer plano", action: "llora de perfil" })).toEqual(["expr-sad", "angle-profile"]);
    expect(sheetWanted({ shot: "Plano medio", action: "llora de perfil" })).toEqual(["angle-profile", "expr-sad"]);
    expect(sheetWanted({ shot: "Plano medio", action: "baila", lipsync: true })).toEqual(["expr-talking"]);
    expect(sheetWanted({ shot: "Plano medio", action: "baila" })).toEqual([]);
  });
  it("plano aéreo", () => {
    expect(aerialShot({ shot: "Plano cenital con dron" })).toBe(true);
    expect(aerialShot({ shot: "Plano medio" })).toBe(false);
  });
  it("lista de cortes corta", () => {
    expect(cutsLabel([4])).toBe("Corte 4");
    expect(cutsLabel([11, 4])).toBe("Cortes 4 y 11");
    expect(cutsLabel([1, 2, 3, 4, 5, 6])).toBe("Cortes 1, 2, 3 y 3 más");
  });
});

describe("grupos de la ficha de un personaje", () => {
  it("sin guion (biblioteca): necesarias la cara y cada look; el resto a pedido", () => {
    const t = tiers(persona, null);
    expect(t.face).toBe("need");
    expect(t["body-a"]).toBe("need");
    expect(t["body-b"]).toBe("need");
    expect(Object.entries(t).filter(([, tier]) => tier === "more")).toHaveLength(10);
  });
  it("con guion: el cuerpo solo de los looks que salen y solo las vistas que piden los cortes", () => {
    const uses = [uso(2), uso(4, { wanted: ["angle-profile"] }), uso(11, { wanted: ["angle-profile", "expr-sad"] }), uso(7, { wanted: ["expr-talking"] })];
    const all = sheetTiers("character", sheetTargets(persona), uses);
    expect(all.get("face")).toEqual({ tier: "need", reason: "Va en 4 cortes" });
    expect(all.get("body-a")).toEqual({ tier: "need", reason: "Cortes 2, 4, 7 y 11" });
    expect(all.get("body-b")).toEqual({ tier: "more", reason: "Ningún corte usa este look" });
    expect(all.get("angle-profile")).toEqual({ tier: "script", reason: "Cortes 4 y 11 · de perfil" });
    expect(all.get("expr-talking").tier).toBe("script");
    // Triste es la segunda opción del corte 11: no se pide, porque el corte usaría el perfil.
    expect(all.get("expr-sad").tier).toBe("more");
    expect([...all.values()].filter(value => value.tier === "more")).toHaveLength(9);
  });
  it("un corte sin look elegido necesita todos los looks", () => {
    const all = sheetTiers("character", sheetTargets(persona), [uso(3, { look: "" })]);
    expect(all.get("body-b").tier).toBe("need");
    expect(all.get("body-b").reason).toContain("falta elegir el look");
  });
});

describe("grupos de la ficha de un escenario", () => {
  it("sin guion: vista general necesaria, detalle y aérea a pedido", () => {
    expect(tiers(lugar, null)).toEqual({ view: "need", detail: "more", aerial: "more", reverse: "more" });
  });
  it("aérea solo si un corte es aéreo; detalle como segunda foto de los demás", () => {
    expect(tiers(lugar, [uso(1), uso(2)])).toEqual({ view: "need", detail: "script", aerial: "more", reverse: "more" });
    const all = sheetTiers("location", sheetTargets(lugar), [uso(1), uso(5, { aerial: true })]);
    expect(all.get("aerial")).toEqual({ tier: "script", reason: "Corte 5 es plano aéreo" });
    expect(all.get("detail").reason).toBe("Segunda foto en corte 1");
  });
});

describe("por mi cuenta", () => {
  it("dice en qué orden adjuntar las fotos, antes del prompt de la app", () => {
    expect(sheetOwnText("PROMPT", ["the face of Valeria", "the outfit to wear"])).toBe(
      "Attach the reference images in this order:\nImage 1: the face of Valeria.\nImage 2: the outfit to wear.\n\nPROMPT");
    expect(sheetOwnText("PROMPT", [])).toBe("PROMPT");
  });
});

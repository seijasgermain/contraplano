// Vestuario y fichas (src/dominio/vestuario.js y fichas.js): la ropa del prompt contra la del look, y el rol de cada foto.
import { describe, expect, it } from "vitest";
import { addLookWardrobe, mainGarments, unsureWardrobe, wardrobeCheck, wardrobeIssue } from "../../src/dominio/vestuario.js";
import { sheetRoleFor } from "../../src/dominio/fichas.js";

const palette = (wardrobe) => new Map([["P1:look", { item: { id: "P1", name: "Lucía" }, look: { wardrobe } }]]);

describe("ropa del look", () => {
  it("detecta un vestido en el prompt cuando el look es top y leggings", () => {
    const check = wardrobeCheck("A woman in a grey satin slip dress dances on a rooftop, 9:16", [], palette("top negro y leggings grises"), "P1:look");
    expect(check.conflict).toBe(true);
    expect(check.phrases.join(" ")).toMatch(/dress/);
    expect(wardrobeIssue(check)).toMatch(/otra ropa/);
  });

  it("sin conflicto cuando el prompt nombra la misma prenda", () => {
    const check = wardrobeCheck("A woman in a black top and grey leggings dances", [], palette("top negro y leggings grises"), "P1:look");
    expect(check.conflict).toBe(false);
    expect(check.missing).toBe(false);
  });

  it("avisa si el prompt no nombra la ropa del look", () => {
    const check = wardrobeCheck("Close-up of her hands holding a phone", [], palette("vestido rojo largo"), "P1:look");
    expect(check.missing).toBe(true);
  });

  it("una ficha «X o Y» no se puede comprobar", () => {
    expect(unsureWardrobe("vestido o falda")).toBe(true);
    expect(unsureWardrobe("vestido rojo")).toBe(false);
    expect(mainGarments("vestido rojo largo").length).toBe(1);
  });

  it("addLookWardrobe agrega la ropa antes de la relación de aspecto", () => {
    const check = { info: { item: { id: "P1", name: "Lucía" }, look: { wardrobe: "vestido rojo." } } };
    const out = addLookWardrobe("Close-up of hands. Vertical 9:16.", [check], "en");
    expect(out.text).toBe("Close-up of hands. Wardrobe of Lucía, exactly as in the outfit reference photo: vestido rojo. Vertical 9:16.");
    expect(out.marks).toEqual([{ ref: "P1", que: "vestuario", texto: "vestido rojo" }]);
  });
});

describe("rol de cada foto por su nombre", () => {
  it("personajes y lugares", () => {
    expect(sheetRoleFor("Lucia_retrato.jpg")).toBe("face");
    expect(sheetRoleFor("cuerpo-entero.png")).toBe("body");
    expect(sheetRoleFor("perfil.webp")).toBe("angle-profile");
    expect(sheetRoleFor("sonriendo.jpg")).toBe("expr-happy");
    expect(sheetRoleFor("foto.jpg")).toBe("");
    expect(sheetRoleFor("vista-drone.jpg", "location")).toBe("aerial");
    expect(sheetRoleFor("interior.jpg", "location")).toBe("view");
  });
});

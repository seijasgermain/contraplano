import { describe, expect, it } from "vitest";
import { direccionNarrativa, pautaAudio } from "../../src/dominio/propuesta.js";

describe("Dirección de propuestas narrativas", () => {
  it.each([[10, 1], [60, 3], [600, 30], [1200, 30]])("adapta la apertura a %i segundos", (total, inicio) => {
    expect(direccionNarrativa(total, "cut")).toContain("primeros " + inicio + " s");
  });

  it("mantiene las voces de personajes separadas del narrador", () => {
    expect(direccionNarrativa(60, "cut")).toContain("caber completa");
    expect(direccionNarrativa(60, "continuous")).toContain("cruzar cambios de plano");
    expect(direccionNarrativa(60, "none")).toContain("No añadas narrador");
    expect(pautaAudio("cut")).toContain("frases del narrador");
    for (const modo of ["continuous", "none"]) expect(pautaAudio(modo)).toContain("es y en vacíos");
  });

  it("solo pide conservar decisiones anteriores al revisar", () => {
    expect(direccionNarrativa(120, "cut")).not.toContain("cambios solicitados");
    expect(direccionNarrativa(120, "cut", true)).toContain("cambios solicitados");
  });
});

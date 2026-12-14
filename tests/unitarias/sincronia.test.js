import { describe, expect, it } from "vitest";
import { cambioEnOtroLado, esConflicto } from "../../src/dominio/sincronia.js";

describe("guardar en Drive sin pisar otro dispositivo", () => {
  it("mira Drive solo si la versión no es la conocida", () => {
    expect(cambioEnOtroLado({ version: 5 }, { version: "5" })).toBe(false);
    expect(cambioEnOtroLado({ version: 6 }, { version: "5" })).toBe(true);
    expect(cambioEnOtroLado({ version: 1 }, undefined)).toBe(true);
  });

  const proyecto = { updated: "2026-12-14T10:00:00Z" };
  it("Drive con lo último que guardamos aquí no es conflicto aunque cambie la versión (fallo del PR 13)", () => {
    expect(esConflicto({ otro: { updated: "T1" }, proyecto, conocido: { version: "5", updated: "T1" }, distinto: true })).toBe(false);
  });

  it("Drive con otra fecha que la que guardamos es conflicto", () => {
    expect(esConflicto({ otro: { updated: "T2" }, proyecto, conocido: { version: "5", updated: "T1" }, distinto: true })).toBe(true);
  });

  it("igual contenido o sin poder leer Drive: no es conflicto", () => {
    expect(esConflicto({ otro: { updated: "T2" }, proyecto, conocido: { version: "5", updated: "T1" }, distinto: false })).toBe(false);
    expect(esConflicto({ otro: null, proyecto, conocido: { version: "5" }, distinto: true })).toBe(false);
  });

  it("sin registro en este dispositivo: conflicto solo si lo de Drive es más nuevo", () => {
    expect(esConflicto({ otro: { updated: "2026-12-14T11:00:00Z" }, proyecto, conocido: undefined, distinto: true })).toBe(true);
    expect(esConflicto({ otro: { updated: "2026-12-14T09:00:00Z" }, proyecto, conocido: undefined, distinto: true })).toBe(false);
  });
});

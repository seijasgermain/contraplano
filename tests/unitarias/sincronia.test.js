import { describe, expect, it } from "vitest";
import { cambioEnOtroLado, esConflicto, traerDeDrive } from "../../src/dominio/sincronia.js";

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

describe("traer lo último de Drive (otro dispositivo)", () => {
  const conocido = { version: "5", updated: "2026-12-20T10:00:00.000Z" };
  const local = { updated: "2026-12-20T10:00:00.000Z" };
  const remoto = { updated: "2026-12-20T11:00:00.000Z" };

  it("trae lo de Drive si es más nuevo y aquí no se cambió nada desde la última vez", () => {
    expect(traerDeDrive({ local, remoto, conocido, pendiente: false })).toBe(true);
  });

  it("no trae si aquí hay cambios sin subir (en la cola o más nuevos que lo último sincronizado)", () => {
    expect(traerDeDrive({ local, remoto, conocido, pendiente: true })).toBe(false);
    expect(traerDeDrive({ local: { updated: "2026-12-20T10:30:00.000Z" }, remoto, conocido, pendiente: false })).toBe(false);
  });

  it("no trae si Drive no es más nuevo, si no hay nada o si está desechado", () => {
    expect(traerDeDrive({ local, remoto: local, conocido, pendiente: false })).toBe(false);
    expect(traerDeDrive({ local, remoto: null, conocido, pendiente: false })).toBe(false);
    expect(traerDeDrive({ local, remoto: { ...remoto, estado: "desechado" }, conocido, pendiente: false })).toBe(false);
  });

  it("si este dispositivo nunca sincronizó ese proyecto, decide el aviso de conflicto", () => {
    expect(traerDeDrive({ local, remoto, conocido: undefined, pendiente: false })).toBe(false);
  });

  it("sin proyecto aquí, trae lo de Drive", () => {
    expect(traerDeDrive({ local: null, remoto, pendiente: false })).toBe(true);
  });
});

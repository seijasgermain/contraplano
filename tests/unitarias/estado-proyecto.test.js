import { describe, expect, it } from "vitest";
import { conEstado, estadoDe, juntarSinRepetir, repartirPorEstado, restaurarEstado, resumenPendientes } from "../../src/dominio/estado-proyecto.js";
import { emptyProject, readProject } from "../../src/dominio/archivo.js";

const piezas = { prompts: () => [], tomas: null };

describe("estado del proyecto (archivar o desechar)", () => {
  it("lo de antes o lo raro cuenta como activo", () => {
    expect(restaurarEstado(undefined)).toBe("activo");
    expect(restaurarEstado("borrado")).toBe("activo");
    expect(restaurarEstado("archivado")).toBe("archivado");
    expect(restaurarEstado("desechado")).toBe("desechado");
  });

  it("lee el estado del proyecto o de las propiedades del archivo de Drive", () => {
    expect(estadoDe({ estado: "archivado" })).toBe("archivado");
    expect(estadoDe({ appProperties: { estado: "desechado" } })).toBe("desechado");
    expect(estadoDe({ appProperties: {} })).toBe("activo");
    expect(estadoDe(null)).toBe("activo");
  });

  it("reparte en activos y archivados y deja fuera los desechados", () => {
    const lista = [{ id: "a" }, { id: "b", estado: "archivado" }, { id: "c", estado: "desechado" }, { id: "d", appProperties: { estado: "archivado" } }];
    const { activos, archivados } = repartirPorEstado(lista);
    expect(activos.map((p) => p.id)).toEqual(["a"]);
    expect(archivados.map((p) => p.id)).toEqual(["b", "d"]);
  });

  it("junta archivados de varias fuentes sin repetir el mismo proyecto", () => {
    const drive = [{ id: "1", de: "drive" }];
    const carpeta = [{ id: "1", de: "carpeta" }, { id: "2", de: "carpeta" }];
    const navegador = [{ id: "2", de: "navegador" }, { id: "3", de: "navegador" }];
    expect(juntarSinRepetir([drive, carpeta, navegador]).map((p) => p.de)).toEqual(["drive", "carpeta", "navegador"]);
  });

  it("cambiar el estado no toca el resto del proyecto y avanza la fecha", () => {
    const p = { ...emptyProject(), name: "Clip", updated: "2026-12-01T00:00:00.000Z" };
    const q = conEstado(p, "archivado", "2026-12-15T10:00:00.000Z");
    expect(q).toMatchObject({ name: "Clip", estado: "archivado", updated: "2026-12-15T10:00:00.000Z" });
    expect(p.estado).toBe("activo");
  });

  it("el archivo del proyecto guarda el estado y los proyectos viejos quedan activos", () => {
    expect(emptyProject().estado).toBe("activo");
    const viejo = { ...emptyProject() };
    delete viejo.estado;
    expect(readProject(viejo, piezas).estado).toBe("activo");
    expect(readProject({ ...emptyProject(), estado: "archivado" }, piezas).estado).toBe("archivado");
    expect(readProject({ ...emptyProject(), estado: "x" }, piezas).estado).toBe("activo");
  });

  it("resume lo que espera subir", () => {
    expect(resumenPendientes([])).toBe("");
    expect(resumenPendientes(["a"])).toBe("1 archivo generado que espera subir a Drive");
    expect(resumenPendientes(["a", "b"])).toBe("2 archivos generados que esperan subir a Drive");
  });
});

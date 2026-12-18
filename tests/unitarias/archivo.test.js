import { describe, expect, it, vi } from "vitest";
import { emptyProject, newId, readProject, validFolderName } from "../../src/dominio/archivo.js";

const piezas = { prompts: vi.fn(() => [{ index: 1 }]), tomas: null };

describe("archivo del proyecto", () => {
  it("proyecto vacío con id de 16 hex", () => {
    const p = emptyProject();
    expect(p.id).toMatch(/^[0-9a-f]{16}$/);
    expect(newId()).not.toBe(newId());
    expect(p).toMatchObject({ version: 1, duration: 60, format: "16:9", kind: "narrative", plan: null });
  });

  it("nombres de carpeta seguros", () => {
    expect(validFolderName("Mi video")).toBe(true);
    for (const malo of ["", ".", "..", "a/b", "a\\b", "a\0", "x".repeat(256), 5]) expect(validFolderName(malo)).toBe(false);
  });

  it("rechaza lo que no es un proyecto", () => {
    expect(() => readProject(null, piezas)).toThrow("no es un proyecto");
    expect(() => readProject({ ...emptyProject(), id: "corto" }, piezas)).toThrow("no es un proyecto");
    expect(() => readProject({ ...emptyProject(), duration: 61 }, piezas)).toThrow("no es un proyecto");
  });

  it("vuelve a leer un proyecto guardado sin perder datos y corrige el formato viejo 19:6", () => {
    const base = { ...emptyProject(), name: "Clip", story: "Historia", folder: "Clip", kind: "music", revision: 3, format: "19:6", promptLang: "es", demo: true };
    const p = readProject(JSON.parse(JSON.stringify(base)), piezas);
    expect(p).toMatchObject({ name: "Clip", story: "Historia", folder: "Clip", kind: "music", revision: 3, format: "16:9", promptLang: "es", demo: true });
  });

  it("limpia valores raros", () => {
    const p = readProject({ ...emptyProject(), kind: "otro", revision: -1, folder: "../x", promptModel: "mal modelo!", promptStyle: "x".repeat(40), reference: { kind: "imported", text: "  " } }, piezas);
    expect(p).toMatchObject({ kind: "narrative", revision: 0, folder: "", promptModel: "", reference: null });
    expect(p.promptStyle).toHaveLength(16);
  });

  it("referencia importada se recorta a 200.000 caracteres", () => {
    const p = readProject({ ...emptyProject(), reference: { kind: "imported", text: "a".repeat(200010) } }, piezas);
    expect(p.reference.text).toHaveLength(200000);
  });
});

describe("proyecto con propuesta guardada", () => {
  const plan = {
    title: "T", summary: "S", visual: "V", duration: 60, format: "16:9", revision: 2,
    chapters: [{ title: "Azotea", story: "Llega" }],
    cuts: [{ chapter: 0, shot: "Plano general", camera: "Fija", action: "Lucía mira", duration: 60 }],
    cast: [], locations: [],
  };

  it("restaura el plan, los prompts aprobados y las tomas con las piezas que recibe", () => {
    const prompts = vi.fn(() => [{ index: 1, image: "i", animation: "a" }]);
    const tomas = vi.fn(() => ({ list: [] }));
    const p = readProject({ ...emptyProject(), plan, approved: true, prompts: [{}] }, { prompts, tomas });
    expect(p.plan.cuts).toHaveLength(1);
    expect(p.approved).toBe(true);
    expect(prompts).toHaveBeenCalledWith([{}], p.plan);
    expect(p.prompts[0].image).toBe("i");
    expect(p.takes).toEqual({ list: [] });
  });

  it("sin aprobar no hay prompts y sin proyecto de tomas no hay tomas", () => {
    const p = readProject({ ...emptyProject(), plan, prompts: [{}] }, { prompts: () => { throw new Error("no"); } });
    expect(p.prompts).toBeNull();
    expect(p.takes).toBeNull();
  });

  it("sin el lector de tomas, las tomas guardadas se conservan tal cual (no se borran al recargar)", () => {
    const takes = { key: "k", list: [{ id: "t1", cuts: [1, 2], mode: "image", runs: 1 }] };
    const p = readProject({ ...emptyProject(), plan, takes }, { prompts: () => [] });
    expect(p.takes).toEqual(takes);
    expect(p.takes).not.toBe(takes);
  });

  it("un plan con duración imposible no abre", () => {
    expect(() => readProject({ ...emptyProject(), plan: { ...plan, duration: 7 } }, piezas)).toThrow("duración o formato");
  });
});

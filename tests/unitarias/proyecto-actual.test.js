import { describe, expect, it, vi } from "vitest";
import { ACTIVE_PROJECT, PROJECT_PREFIX, crearBorradores } from "../../src/proveedores/borradores.js";
import { crearProyectoActual } from "../../src/casos/proyecto-actual.js";

function almacenFalso(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => { datos.set(k, String(v)); },
    removeItem: (k) => { datos.delete(k); },
    claves: () => [...datos.keys()],
  };
}

describe("borradores en el navegador", () => {
  it("guarda, lee y recuerda el abierto", () => {
    const almacen = almacenFalso();
    const b = crearBorradores({ almacen });
    expect(b.guardar({ id: "p1", name: "A" }, { activo: true })).toBe(true);
    expect(b.leer("p1")).toEqual({ id: "p1", name: "A" });
    expect(b.activo()).toBe("p1");
    expect(almacen.datos.get(PROJECT_PREFIX + "p1")).toContain('"A"');
    expect(b.guardar({ id: "p2" })).toBe(true);
    expect(almacen.datos.get(ACTIVE_PROJECT)).toBe("p1");
  });

  it("quita un borrador (desechar) y olvida que estaba abierto", () => {
    const almacen = almacenFalso();
    const b = crearBorradores({ almacen });
    b.guardar({ id: "p1" }, { activo: true });
    b.guardar({ id: "p2" });
    expect(b.quitar("p1")).toBe(true);
    expect(b.leer("p1")).toBeNull();
    expect(b.activo()).toBe("");
    expect(b.leer("p2")).toEqual({ id: "p2" });
    expect(crearBorradores({ almacen: { ...almacenFalso(), removeItem: () => { throw new Error(); } } }).quitar("x")).toBe(false);
  });

  it("si el navegador no deja guardar, avisa con false", () => {
    const b = crearBorradores({ almacen: { ...almacenFalso(), setItem: () => { throw new Error("lleno"); } } });
    expect(b.guardar({ id: "x" })).toBe(false);
  });

  it("uno dañado no esconde a los demás y solo cuenta proyectos", () => {
    const b = crearBorradores({ almacen: almacenFalso({ [PROJECT_PREFIX + "a"]: '{"id":"a"}', [PROJECT_PREFIX + "b"]: "{roto", "contraplano:otra": "1" }) });
    expect(b.todos()).toEqual([{ id: "a" }]);
    expect(b.leer("b")).toBeNull();
    expect(b.leer("nada")).toBeNull();
  });

  it("sin almacén usable no falla", () => {
    const roto = { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); }, claves: () => { throw new Error(); } };
    const b = crearBorradores({ almacen: roto });
    expect(b.activo()).toBe("");
    expect(b.todos()).toEqual([]);
    expect(b.leer("a")).toBeNull();
  });
});

describe("proyecto abierto (estado central)", () => {
  it("avisa al abrir y al guardar", () => {
    const almacen = almacenFalso();
    const actual = crearProyectoActual({ borradores: crearBorradores({ almacen }) });
    const abierto = vi.fn();
    const guardado = vi.fn();
    actual.al("abierto", abierto);
    const dejar = actual.al("guardado", guardado);
    expect(actual.guardar()).toBe(false);
    const p = { id: "p" };
    actual.abrir(p);
    expect(abierto).toHaveBeenCalledWith(p);
    expect(actual.actual()).toBe(p);
    expect(actual.guardar({ cambio: false })).toBe(true);
    expect(guardado).toHaveBeenCalledWith({ proyecto: p, ok: true, cambio: false });
    dejar();
    actual.guardar();
    expect(guardado).toHaveBeenCalledOnce();
  });

  it("un oyente que falla no impide avisar a los demás", () => {
    const actual = crearProyectoActual({ borradores: crearBorradores({ almacen: almacenFalso() }) });
    const otro = vi.fn();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    actual.al("abierto", () => { throw new Error("x"); });
    actual.al("abierto", otro);
    actual.abrir({ id: "a" });
    expect(otro).toHaveBeenCalled();
    error.mockRestore();
  });
});

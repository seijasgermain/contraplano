import { describe, expect, it, vi } from "vitest";
import { crearColaDrive } from "../../src/casos/cola-drive.js";

function armar(opciones = {}) {
  const estados = [];
  const guardados = [];
  const temporizadores = [];
  const cola = crearColaDrive({
    guardar: opciones.guardar || (async (job) => { guardados.push(job); }),
    preparar: opciones.preparar || (async () => null),
    clasificar: (error) => (error.message === "offline" ? { state: "offline" } : { state: "error", lastError: error.message }),
    alEstado: (e) => estados.push(e),
    alConflicto: opciones.alConflicto || vi.fn(),
    alTerminar: opciones.alTerminar || vi.fn(),
    reloj: () => "AHORA",
    poner: (fn, ms) => { temporizadores.push({ fn, ms }); return temporizadores.length; },
    quitar: () => {},
  });
  return { cola, estados, guardados, temporizadores };
}

describe("cola de guardado en Drive", () => {
  it("junta cambios del mismo proyecto y conserva el pedido de exportar", async () => {
    const { cola, guardados, estados } = armar();
    cola.encolar({ id: "a", v: 1 }, { exports: true });
    cola.encolar({ id: "a", v: 2 });
    cola.encolar({ id: "b" });
    expect(cola.pendientes()).toBe(2);
    await cola.vaciar();
    expect(guardados).toEqual([{ project: { id: "a", v: 2 }, exports: true }, { project: { id: "b" }, exports: false }]);
    expect(estados).toEqual([{ state: "saving" }, { state: "saved", savedAt: "AHORA" }]);
    expect(cola.pendientes()).toBe(0);
  });

  it("programa en 2,5 s o ya", () => {
    const { cola, temporizadores } = armar();
    cola.programar();
    cola.programar(true);
    expect(temporizadores.map(t => t.ms)).toEqual([2500, 0]);
  });

  it("sin conexión no intenta y conserva la cola", async () => {
    const guardar = vi.fn();
    const { cola, estados } = armar({ guardar, preparar: async () => "auth" });
    cola.encolar({ id: "a" });
    await cola.vaciar();
    expect(guardar).not.toHaveBeenCalled();
    expect(estados).toEqual([{ state: "auth" }]);
    expect(cola.pendientes()).toBe(1);
  });

  it("si falla, el trabajo vuelve a la cola y se clasifica el error", async () => {
    const { cola, estados } = armar({ guardar: async () => { throw new Error("offline"); } });
    cola.encolar({ id: "a" });
    await cola.vaciar();
    expect(cola.pendientes()).toBe(1);
    expect(estados.at(-1)).toEqual({ state: "offline" });
    expect(cola.ocupada()).toBe(false);
  });

  it("un cambio nuevo durante el guardado no se pisa con el viejo al fallar", async () => {
    let cola;
    ({ cola } = armar({ guardar: async () => { cola.encolar({ id: "a", v: 2 }); throw new Error("x"); } }));
    cola.encolar({ id: "a", v: 1 });
    await cola.vaciar();
    expect(cola.pendientes()).toBe(1);
  });

  it("conflicto: sale de la cola y se entrega para que la persona elija", async () => {
    const alConflicto = vi.fn();
    const conflicto = { project: { id: "a" }, remote: {} };
    const { cola, estados } = armar({ alConflicto, guardar: async () => { throw Object.assign(new Error("conflict"), { conflict: conflicto }); } });
    cola.encolar({ id: "a" });
    await cola.vaciar();
    expect(alConflicto).toHaveBeenCalledWith(conflicto);
    expect(cola.pendientes()).toBe(0);
    expect(estados.at(-1)).toEqual({ state: "conflict" });
  });

  it("no corre dos veces a la vez ni con la cola vacía", async () => {
    let soltar;
    const guardar = vi.fn(() => new Promise(r => { soltar = r; }));
    const { cola } = armar({ guardar });
    await cola.vaciar();
    expect(guardar).not.toHaveBeenCalled();
    cola.encolar({ id: "a" });
    const primera = cola.vaciar();
    await Promise.resolve(); await Promise.resolve();
    expect(cola.ocupada()).toBe(true);
    await cola.vaciar();
    soltar();
    await primera;
    expect(guardar).toHaveBeenCalledOnce();
    cola.encolar({ id: "z" });
    expect(cola.olvidar("z")).toBe(true);
  });
});

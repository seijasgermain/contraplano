// Caso de uso de la llave del dispositivo: qué pedir según el motivo y qué llave recuerda este equipo.
import { describe, expect, it, vi } from "vitest";
import { crearLlave, pedidoDeLlave } from "../../src/casos/llave.js";

function armar({ crear, firmar } = {}) {
  const guardado = new Map();
  const recuerdo = { leer: (u) => guardado.get(u) || "", guardar: (u, id) => guardado.set(u, id), quitar: (u) => guardado.delete(u) };
  const nube = {
    disponible: () => true,
    crear: vi.fn(crear || (async () => ({ estado: "activa", llave: { id: "L1" } }))),
    firmar: vi.fn(firmar || (async () => ({ estado: "activa", llave: { id: "L1" } }))),
  };
  return { llave: crearLlave({ nube, recuerdo, usuario: () => ({ id: "u1", rol: "admin" }) }), nube, guardado };
}

describe("llave del dispositivo (caso de uso)", () => {
  it("sin llave recordada la crea y la recuerda; con llave, pide la huella con esa", async () => {
    const { llave, nube, guardado } = armar();
    await llave.resolver("llave-falta");
    expect(nube.crear).toHaveBeenCalledTimes(1);
    expect(guardado.get("u1")).toBe("L1");
    await llave.resolver("llave-falta");
    expect(nube.firmar).toHaveBeenCalledWith("L1");
    await llave.resolver("firma");
    expect(nube.firmar).toHaveBeenCalledTimes(2);
  });

  it("si queda esperando aprobación lo dice con su motivo", async () => {
    const { llave } = armar({ crear: async () => ({ estado: "pendiente", llave: { id: "L2" }, mensaje: "Espera aprobación." }) });
    await expect(llave.resolver("llave-falta")).rejects.toMatchObject({ motivo: "llave-pendiente", message: "Espera aprobación." });
    expect(llave.recordada()).toBe(true);
  });

  it("si la llave recordada ya no existe, la olvida y crea otra", async () => {
    const { llave, nube, guardado } = armar({ firmar: async () => { throw Object.assign(new Error("x"), { code: "llave-falta" }); } });
    guardado.set("u1", "VIEJA");
    await llave.resolver("llave-vencida");
    expect(nube.crear).toHaveBeenCalledTimes(1);
    expect(guardado.get("u1")).toBe("L1");
  });

  it("si el equipo ya tenía una llave (datos borrados), basta la huella", async () => {
    const { llave, nube, guardado } = armar({ crear: async () => { throw Object.assign(new Error("ya"), { yaExiste: true }); } });
    await llave.resolver("llave-falta");
    expect(nube.firmar).toHaveBeenCalledWith("");
    expect(guardado.get("u1")).toBe("L1");
  });

  it("cada motivo tiene su botón", () => {
    expect(pedidoDeLlave("llave-falta").boton).toBe("Activar con mi huella");
    expect(pedidoDeLlave("llave-falta", { recordada: true }).boton).toBe("Usar mi huella");
    expect(pedidoDeLlave("firma").texto).toMatch(/US\$ 2/);
    expect(pedidoDeLlave("llave-vencida").boton).toBe("Renovar con mi huella");
  });
});

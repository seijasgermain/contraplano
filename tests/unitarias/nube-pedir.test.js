import { describe, expect, it, vi } from "vitest";
import { SIN_RESPUESTA, pedirALaNube } from "../../src/proveedores/nube-pedir.js";

const corte = () => { throw new TypeError("Failed to fetch"); };
const esperar = async () => {};

describe("llamadas a la nube sin respuesta", () => {
  it("una lectura se repite y sigue si vuelve la conexión", async () => {
    const pedir = vi.fn().mockImplementationOnce(corte).mockResolvedValue("bien");
    expect(await pedirALaNube(pedir, "/api/admin/claves", {}, { esperar })).toBe("bien");
    expect(pedir).toHaveBeenCalledTimes(2);
  });
  it("si no vuelve, lo explica en español tras tres intentos", async () => {
    const pedir = vi.fn(corte);
    await expect(pedirALaNube(pedir, "/api/admin/claves", {}, { esperar })).rejects.toMatchObject({ message: SIN_RESPUESTA, code: "sin-red" });
    expect(pedir).toHaveBeenCalledTimes(3);
  });
  it("un cambio nunca se repite solo", async () => {
    const pedir = vi.fn(corte);
    await expect(pedirALaNube(pedir, "/api/admin/claves", { method: "POST" }, { esperar })).rejects.toThrow("no sabemos si el cambio se hizo");
    expect(pedir).toHaveBeenCalledTimes(1);
  });
});

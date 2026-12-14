import { describe, expect, it } from "vitest";
import { leerClavesNube } from "../../src/proveedores/nube-claves.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("claves de la nube", () => {
  it("solo sí o no por servicio, nunca la clave", async () => {
    const { claves, error } = await leerClavesNube({ pedir: async () => json({ gemini: true, claude: "sk-x", raro: true }) });
    expect(error).toBe("");
    expect(claves.gemini).toBe(true);
    expect(claves.claude).toBe(false);
    expect(Object.keys(claves)).toHaveLength(8);
  });

  it("explica el error del servidor", async () => {
    expect(await leerClavesNube({ pedir: async () => json({ error: { message: "Sin sesión" } }, 401) })).toEqual({ claves: null, error: "Sin sesión" });
    expect((await leerClavesNube({ pedir: async () => json({}, 500) })).error).toBe("el servidor respondió 500.");
  });

  it("sin intermediario (HTML o redirección) no hay claves ni error", async () => {
    expect(await leerClavesNube({ pedir: async () => new Response("<html>") })).toEqual({ claves: null, error: "" });
    expect(await leerClavesNube({ pedir: async () => new Response("x", { status: 404 }) })).toEqual({ claves: null, error: "" });
  });

  it("Access vencido", async () => {
    const r = { type: "opaqueredirect", ok: false, status: 0, headers: new Headers() };
    expect((await leerClavesNube({ pedir: async () => r })).error).toContain("Access venció");
  });
});

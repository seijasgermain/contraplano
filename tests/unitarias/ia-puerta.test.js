// Puerta única a las IA (src/proveedores/ia.js) con un fetch falso: ruta por la nube, errores claros y gasto.
import { describe, expect, it, vi } from "vitest";
import { crearIA, mensajeDeError, porLaNube } from "../../src/proveedores/ia.js";

const json = (cuerpo, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });
const gemini = (texto, extra = {}) => ({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: texto }] }, ...extra }], usageMetadata: { promptTokenCount: 10 } });

function armar(respuesta, { clave = "", nube = true } = {}) {
  const pedir = vi.fn(async () => (typeof respuesta === "function" ? respuesta() : respuesta));
  const alUsar = vi.fn();
  const ia = crearIA({ ajustes: () => ({ key: clave, model: "gemini-3.8-flash", effort: "auto" }), enNube: () => nube, alUsar, pedir });
  return { ia, pedir, alUsar };
}

describe("pedido", () => {
  it("sin clave propia va por la nube, sin cabeceras de clave", async () => {
    const { ia, pedir, alUsar } = armar(json(gemini("{\"ok\":true}")));
    expect(await ia.generar("gemini", [{ text: "hola" }], { type: "object" }, { purpose: "Prueba" })).toEqual({ ok: true });
    const [url, init] = pedir.mock.calls[0];
    expect(url).toBe("/api/ai/gemini/v1beta/models/gemini-3.8-flash:generateContent");
    expect(init.headers["x-goog-api-key"]).toBeUndefined();
    expect(init.headers["X-Contraplano"]).toBe("1");
    expect(alUsar).toHaveBeenCalledWith("gemini", "gemini-3.8-flash", expect.any(Object), "Prueba", false);
  });

  it("con clave propia va directo al proveedor", async () => {
    const { ia, pedir } = armar(json(gemini("{}")), { clave: "mi-clave" });
    await ia.generar("gemini", [{ text: "x" }], {});
    expect(pedir.mock.calls[0][0]).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\//);
    expect(pedir.mock.calls[0][1].headers["x-goog-api-key"]).toBe("mi-clave");
  });

  it("la búsqueda web exige que Gemini haya buscado", async () => {
    const sinBuscar = armar(json(gemini("{}")));
    await expect(sinBuscar.ia.generar("gemini", [], {}, { googleSearch: true })).rejects.toThrow(/sin buscar/);
    const conBusqueda = armar(json(gemini("{\"a\":1}", { groundingMetadata: { webSearchQueries: ["bpm"] } })));
    expect(await conBusqueda.ia.generar("gemini", [], {}, { googleSearch: true })).toEqual({ a: 1 });
    expect(JSON.parse(conBusqueda.pedir.mock.calls[0][1].body).tools).toEqual([{ googleSearch: {} }]);
  });
});

describe("errores claros", () => {
  it("el error que la nube manda en el cuerpo (contraplanoStatus) cuenta como error", async () => {
    const { ia, alUsar } = armar(json({ contraplanoStatus: 429, error: { message: "quota" } }));
    await expect(ia.generar("gemini", [], {})).rejects.toThrow("Gemini alcanzó el límite de uso");
    expect(alUsar).not.toHaveBeenCalled();
  });

  it("respuesta cortada, rechazada, no JSON, sin conexión y tiempo agotado", async () => {
    await expect(armar(json({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "{" }] } }] })).ia.generar("gemini", [], {})).rejects.toThrow(/cortó/);
    await expect(armar(json({ candidates: [{ finishReason: "SAFETY" }] })).ia.generar("gemini", [], {})).rejects.toThrow(/políticas/);
    await expect(armar(json(gemini("[1,2]"))).ia.generar("gemini", [], {})).rejects.toThrow(/no devolvió un resultado utilizable/);
    await expect(armar(() => new Response("   ", { status: 200, headers: { "Content-Type": "application/json" } })).ia.generar("claude", [], {})).rejects.toThrow(/no llegó completa/);
    await expect(armar(() => { throw new TypeError("red"); }).ia.generar("gemini", [], {})).rejects.toThrow(/No se pudo conectar con Gemini/);
    await expect(armar(() => { throw Object.assign(new Error("t"), { name: "TimeoutError" }); }).ia.generar("gemini", [], {})).rejects.toThrow(/tardó demasiado/);
  });

  it("mensajes por código", () => {
    const base = { name: "Claude", detail: "", viaCloud: false, deLaNube: false, key: "" };
    expect(mensajeDeError({ ...base, status: 412, viaCloud: true, deLaNube: true, detail: "No hay una clave" })).toBe("Claves en la nube · No hay una clave");
    expect(mensajeDeError({ ...base, status: 401 })).toMatch(/rechazó la clave/);
    expect(mensajeDeError({ ...base, status: 404 })).toMatch(/no está disponible/);
    expect(mensajeDeError({ ...base, status: 524 })).toMatch(/524/);
    expect(mensajeDeError({ ...base, status: 503 })).toMatch(/saturado/);
    expect(mensajeDeError({ ...base, status: 400, detail: "bad sk-123 here", key: "sk-123" })).toBe("Claude · bad •••• here");
    expect(mensajeDeError({ ...base, status: 418 })).toBe("Claude devolvió un error (418).");
  });

  it("porLaNube conserva la búsqueda de la dirección", () => {
    const r = porLaNube({ url: "https://api.deezer.com/search?q=a", headers: { Authorization: "x" } }, "deezer");
    expect(r).toEqual({ url: "/api/ai/deezer/search?q=a", headers: { "X-Contraplano": "1" } });
  });
});

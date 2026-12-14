// WaveSpeed (src/proveedores/wavespeed.js): enviar, esperar con reloj falso, errores claros y saldo.
import { describe, expect, it, vi } from "vitest";
import { crearWaveSpeed, waveError, waveProgress } from "../../src/proveedores/wavespeed.js";

const json = (cuerpo, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });

function armar(respuestas, { nube = true } = {}) {
  let ahora = 0;
  const cola = [...respuestas];
  const pedir = vi.fn(async () => { const r = cola.shift(); if (r instanceof Error) throw r; return r; });
  const wave = crearWaveSpeed({ enNube: () => nube, pedir, esperar: async (ms) => { ahora += ms; }, reloj: () => ahora });
  return { wave, pedir };
}

describe("trabajos", () => {
  it("envía, avisa el id, sigue en cola y entrega el archivo", async () => {
    const { wave, pedir } = armar([
      json({ code: 200, data: { id: "trabajo-1" } }),
      json({ code: 200, data: { status: "created" } }),
      new TypeError("red caída un momento"),
      json({ code: 200, data: { status: "processing" } }),
      json({ code: 200, data: { status: "completed", outputs: ["http://inseguro", "https://cdn/x.png"] } }),
    ]);
    const fases = [];
    const onId = vi.fn();
    const resultado = await wave.ejecutar("/api/v3/modelo", { prompt: "p" }, { onTick: (s, f) => fases.push(f), limit: 60000, onId });
    expect(resultado).toEqual({ id: "trabajo-1", remote: "https://cdn/x.png" });
    expect(onId).toHaveBeenCalledWith("trabajo-1");
    expect(fases).toEqual(["created", "created", "processing", "completed"]);
    expect(pedir.mock.calls[0][0]).toBe("/api/ai/wavespeed/api/v3/modelo");
    expect(wave.activos()).toBe(0);
  });

  it("un trabajo fallido o sin archivo termina con error final", async () => {
    const fallo = armar([json({ code: 200, data: { status: "failed", error: "nsfw content" } })]);
    await expect(fallo.wave.esperar("t1", { limit: 60000 })).rejects.toMatchObject({ final: true, message: expect.stringMatching(/normas de contenido/) });
    const vacio = armar([json({ code: 200, data: { status: "completed", outputs: [] } })]);
    await expect(vacio.wave.esperar("t1", { limit: 60000 })).rejects.toMatchObject({ final: true });
  });

  it("se rinde pasado el límite de tiempo", async () => {
    const { wave } = armar(Array.from({ length: 50 }, () => json({ code: 200, data: { status: "processing" } })));
    await expect(wave.esperar("t1", { limit: 10000 })).rejects.toThrow(/sigue trabajando/);
  });

  it("sin clave en la nube ni intenta; sin id válido avisa", async () => {
    await expect(armar([], { nube: false }).wave.json("/api/v3/balance")).rejects.toThrow(/WAVESPEED_API_KEY/);
    await expect(armar([json({ code: 200, data: { id: "x" } })]).wave.ejecutar("/m", {}, { limit: 1000 })).rejects.toThrow(/identificador/);
  });

  it("saldo", async () => {
    expect(await armar([json({ code: 200, data: { balance: "12.5" } })]).wave.saldo()).toBe(12.5);
    expect(await armar([json({ code: 200, data: { balance: "x" } })]).wave.saldo()).toBeNull();
  });
});

describe("mensajes", () => {
  it("errores claros", () => {
    expect(waveError(412, null)).toMatch(/Falta la clave/);
    expect(waveError(402, {})).toMatch(/saldo/);
    expect(waveError(0, { message: "Insufficient balance" })).toMatch(/saldo/);
    expect(waveError(401, {})).toMatch(/rechazó la clave/);
    expect(waveError(429, {})).toMatch(/demasiadas solicitudes/);
    expect(waveError(500, { message: "boom" })).toBe("WaveSpeed · boom");
    expect(waveProgress("Imagen", 75, "processing")).toBe("Imagen · generándose en WaveSpeed · 1:15");
  });
});

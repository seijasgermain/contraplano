import { describe, expect, it } from "vitest";
import { costoDeToma, errorDeSand, idDeLinea, jsonl, leerEstado, leerLinea, lineaDeLote, lineaDelResultado, plazoDeLote, segundosDeLote } from "../../src/dominio/sand-lote.js";

describe("Sand AI por lote", () => {
  it("cobra segundos enteros entre 4 y 30 a US$ 0,05", () => {
    expect(segundosDeLote(7.2)).toBe(8);
    expect(segundosDeLote(8)).toBe(8);
    expect(segundosDeLote(2)).toBe(4);
    expect(segundosDeLote(40)).toBe(30);
    expect(costoDeToma(8)).toBeCloseTo(0.4);
  });

  it("arma la línea con el cuerpo de /v2/generations e imágenes como referencia", () => {
    const linea = lineaDeLote({ customId: idDeLinea("t3", 2), prompt: "Plano 1…", imagenes: ["data:image/png;base64,AAA"], total: 8, formato: "9:16", audio: true });
    expect(linea.custom_id).toBe("t3-2");
    expect(linea.body).toMatchObject({ model: "magi-2", duration: 8, aspectRatio: "9:16", resolution: "1080p", generateAudio: true });
    expect(linea.body.parts[0].type).toBe("text");
    expect(linea.body.parts[0].text).toContain("opening frame");
    expect(linea.body.parts[1]).toEqual({ type: "reference_image", image: { url: "data:image/png;base64,AAA" } });
    expect(linea.body.parts.some((p) => /first_frame/.test(JSON.stringify(p)))).toBe(false);
    const varias = lineaDeLote({ customId: "x", prompt: "p", imagenes: ["a", "b", "c"], total: 9, formato: "raro" });
    expect(varias.body.aspectRatio).toBe("adaptive");
    expect(varias.body.parts[0].text).toContain("shot N");
    expect(varias.body.generateAudio).toBe(false);
    expect(() => lineaDeLote({ customId: "x", prompt: " ", imagenes: ["a"], total: 4 })).toThrow();
    expect(() => lineaDeLote({ customId: "x", prompt: "p", imagenes: [], total: 4 })).toThrow();
    expect(jsonl([{ a: 1 }, { b: 2 }])).toBe('{"a":1}\n{"b":2}\n');
  });

  it("plazo 24, 72 o 168 h (72 si no)", () => {
    expect(plazoDeLote(24)).toBe("24h");
    expect(plazoDeLote(5)).toBe("72h");
  });

  it("lee el estado, la pausa por saldo y el vencimiento", () => {
    expect(leerEstado({ status: "running", progress: { running: 1 } }).texto).toContain("generando");
    expect(leerEstado({ status: "running", progress: { running: 0, pending: 1 } }).terminado).toBe(false);
    expect(leerEstado({ status: "running", pause: "insufficient_credits" }).pausa).toBe(true);
    expect(leerEstado({ status: "finished", finishReason: "expired", progress: { succeeded: 0 } }).vencido).toBe(true);
    expect(leerEstado({ status: "finished", finishReason: "completed", progress: { succeeded: 1 } }).terminado).toBe(true);
  });

  it("encuentra la toma en el resultado por custom_id", () => {
    const texto = '{"custom_id":"t1-1","task_id":"55","status":"succeeded"}\n\n{"custom_id":"t2-1","status":"failed","error":{"code":"content_policy_violation"}}\nbasura\n';
    expect(leerLinea(lineaDelResultado(texto, "t1-1"))).toEqual({ ok: true, tarea: "55" });
    expect(leerLinea(lineaDelResultado(texto, "t2-1")).texto).toContain("normas de contenido");
    expect(leerLinea(lineaDelResultado(texto, "t9-1")).ok).toBe(false);
  });

  it("errores claros", () => {
    expect(errorDeSand(412, null)).toContain("Claves de servicios");
    expect(errorDeSand(401, { error: { code: "unauthorized" } })).toContain("rechazó la clave");
    expect(errorDeSand(403, { error: { code: "llave-falta", message: "Activa tu huella." } })).toBe("Activa tu huella.");
    expect(errorDeSand(402, null)).toContain("saldo");
    expect(errorDeSand(429, null)).toContain("Espera");
  });
});

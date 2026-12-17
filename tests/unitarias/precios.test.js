// Precios de IA compartidos por la app y la nube.
import { describe, expect, it } from "vitest";
import { aiCost, aiPrice, aiTokens } from "../../compartido/precios.js";
import { MODEL_CATALOG } from "../../src/dominio/modelos.js";

describe("aiPrice", () => {
  it("usa el precio vigente y el de 2027 desde el 1 de enero (hora de Lima)", () => {
    expect(aiPrice("gemini-3.8-flash", "2026-12-31T23:59:00-05:00")).toEqual([0.75, 3.75]);
    expect(aiPrice("gemini-3.8-flash", "2027-01-01T00:00:00-05:00")).toEqual([1.5, 7.5]);
    expect(aiPrice("claude-opus-5-5", "2027-03-01T00:00:00-05:00")).toEqual([4, 20]);
  });

  it("cada modelo de Ajustes de IA tiene precio, también los agregados el 17-dic", () => {
    const sinPrecio = Object.values(MODEL_CATALOG).flat().filter((m) => !aiPrice(m.id, "2026-12-17T12:00:00-05:00")).map((m) => m.id);
    expect(sinPrecio).toEqual([]);
    expect(aiPrice("gemini-4-neon", "2026-12-17T12:00:00-05:00")).toEqual([3, 15]);
    expect(aiPrice("claude-fable-5-2", "2026-12-17T12:00:00-05:00")).toEqual([8, 40]);
    expect(aiPrice("gpt-6.2-sol", "2026-12-17T12:00:00-05:00")).toEqual([2, 10]);
    expect(aiPrice("gpt-6.1-terra", "2026-12-17T12:00:00-05:00")).toEqual([1, 5]);
  });

  it("un modelo desconocido no tiene precio", () => {
    expect(aiPrice("modelo-inventado", "2026-12-13T00:00:00-05:00")).toBeNull();
  });
});

describe("aiTokens", () => {
  it("Gemini cuenta el razonamiento como salida", () => {
    expect(aiTokens("gemini", { usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20, thoughtsTokenCount: 30 } })).toEqual({ input: 100, output: 50 });
  });

  it("Claude suma la caché a la entrada", () => {
    expect(aiTokens("claude", { usage: { input_tokens: 10, cache_creation_input_tokens: 5, cache_read_input_tokens: 2, output_tokens: 7 } })).toEqual({ input: 17, output: 7 });
  });

  it("OpenAI y respuestas sin uso", () => {
    expect(aiTokens("openai", { usage: { input_tokens: 3, output_tokens: 4 } })).toEqual({ input: 3, output: 4 });
    expect(aiTokens("openai", null)).toEqual({ input: 0, output: 0 });
  });
});

describe("aiCost", () => {
  it("calcula el costo en dólares con 6 decimales", () => {
    const { cost } = aiCost("claude", "claude-opus-5-5", { usage: { input_tokens: 1_000_000, output_tokens: 100_000 } }, "2026-12-13T10:00:00-05:00");
    expect(cost).toBe(6);
    expect(aiCost("gemini", "gemini-3.5-flash-lite", { usageMetadata: { promptTokenCount: 1234, candidatesTokenCount: 56 } }, "2026-12-13T10:00:00-05:00").cost).toBe(0.00051);
  });

  it("sin precio conocido el costo es null", () => {
    expect(aiCost("openai", "otro", { usage: { input_tokens: 5 } }, "2026-12-13T10:00:00-05:00").cost).toBeNull();
  });
});

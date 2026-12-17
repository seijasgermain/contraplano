// IA de texto (src/proveedores/ia-formatos.js): el mismo pedido para los 3 proveedores y la misma forma de leer la respuesta.
import { describe, expect, it } from "vitest";
import { aiRequest, closedSchema, decodeAiResponse, looseSchema, modelEffort } from "../../src/proveedores/ia-formatos.js";

const schema = { type: "object", properties: { cuts: { type: "array", minItems: 1, maxItems: 220, items: { type: "object", properties: { a: { type: "string" } } } } } };

describe("pedido", () => {
  it("Gemini recibe el esquema sin límites de cantidad (evita «too many states»)", () => {
    const req = aiRequest("gemini", { key: "k", model: "gemini-3.8-flash", effort: "low" }, [{ text: "hola" }], schema);
    expect(req.url).toContain("gemini-3.8-flash:generateContent");
    expect(req.body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: "low" });
    expect(JSON.stringify(req.body.generationConfig.responseJsonSchema)).not.toMatch(/maxItems|minItems/);
  });

  it("Claude y OpenAI reciben el esquema cerrado y el esfuerzo solo si el modelo lo admite", () => {
    const claude = aiRequest("claude", { key: "k", model: "claude-haiku-4-5", effort: "high" }, [{ text: "a" }, { text: "b" }], schema);
    expect(claude.body.messages[0].content).toBe("a\n\nb");
    expect(claude.body.thinking).toBeUndefined();
    expect(claude.body.max_tokens).toBe(64000);
    expect(claude.body.output_config.format.schema.additionalProperties).toBe(false);
    const openai = aiRequest("openai", { key: "k", model: "gpt-5.4", effort: "high" }, [{ text: "a" }], schema);
    expect(openai.body.reasoning).toEqual({ effort: "high" });
    expect(openai.body.text.format.strict).toBe(true);
  });

  it("modelEffort cae en «auto» con un esfuerzo que el modelo no tiene", () => {
    expect(modelEffort("claude", "claude-haiku-4-5", "high")).toBe("auto");
    expect(modelEffort("openai", "gpt-5.4", "none")).toBe("none");
    expect(closedSchema({ type: "object", properties: {} }).additionalProperties).toBe(false);
    expect(looseSchema(schema).properties.cuts.maxItems).toBeUndefined();
  });
});

describe("respuesta", () => {
  it("Gemini: ignora el pensamiento y marca recortes y rechazos", () => {
    const out = decodeAiResponse("gemini", { candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ thought: true, text: "x" }, { text: "{\"a\"" }, { text: ":1}" }] } }] });
    expect(out).toEqual({ refused: false, truncated: true, text: "{\"a\":1}" });
    expect(decodeAiResponse("gemini", { promptFeedback: { blockReason: "SAFETY" } }).refused).toBe(true);
  });

  it("Claude y OpenAI dan la misma forma", () => {
    expect(decodeAiResponse("claude", { stop_reason: "end_turn", content: [{ type: "thinking" }, { type: "text", text: "ok" }] })).toEqual({ refused: false, truncated: false, text: "ok" });
    expect(decodeAiResponse("claude", { stop_reason: "refusal", content: [] }).refused).toBe(true);
    const openai = decodeAiResponse("openai", { output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: "ok" }] }] });
    expect(openai).toEqual({ refused: false, truncated: false, text: "ok" });
    expect(decodeAiResponse("openai", { incomplete_details: { reason: "max_output_tokens" } }).truncated).toBe(true);
  });
});

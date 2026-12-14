// Pruebas unitarias de la protección contra el error 524 (worker/streaming.js).
import { describe, expect, it } from "vitest";
import { collectStream, keepAlive, mergeGrounding, streamRequest } from "../../worker/proveedores/streaming.js";

// Un stream que entrega el texto en trozos arbitrarios, como llega por la red.
function chunked(text, sizes) {
  const bytes = new TextEncoder().encode(text);
  let at = 0;
  let i = 0;
  return new Response(new ReadableStream({
    pull(controller) {
      if (at >= bytes.length) return controller.close();
      const size = sizes[i++ % sizes.length];
      controller.enqueue(bytes.slice(at, at + size));
      at += size;
    },
  }), { headers: { "Content-Type": "text/event-stream" } });
}

describe("mergeGrounding", () => {
  it("junta las fuentes sin repetir y conserva lo demás", () => {
    const merged = mergeGrounding({ groundingChunks: [{ web: { uri: "a" } }], webSearchQueries: ["q"] }, { groundingChunks: [{ web: { uri: "a" } }, { web: { uri: "b" } }], searchEntryPoint: { x: 1 } });
    expect(merged).toEqual({ groundingChunks: [{ web: { uri: "a" } }, { web: { uri: "b" } }], webSearchQueries: ["q"], searchEntryPoint: { x: 1 } });
  });

  it("sin anterior devuelve una copia", () => {
    const next = { a: [1] };
    const merged = mergeGrounding(undefined, next);
    expect(merged).toEqual(next);
    expect(merged).not.toBe(next);
  });
});

describe("streamRequest", () => {
  it("Gemini pasa a streamGenerateContent con SSE y pide resúmenes de razonamiento", () => {
    const target = new URL("https://g.example/v1beta/models/m:generateContent");
    const body = { generationConfig: { thinkingConfig: { thinkingBudget: 10 } } };
    streamRequest("gemini", target, body);
    expect(target.pathname).toBe("/v1beta/models/m:streamGenerateContent");
    expect(target.searchParams.get("alt")).toBe("sse");
    expect(body.generationConfig.thinkingConfig.includeThoughts).toBe(true);
  });

  it("Gemini sin configuración de razonamiento no la inventa", () => {
    const body = {};
    streamRequest("gemini", new URL("https://g.example/v1beta/models/m:generateContent"), body);
    expect(body).toEqual({});
  });

  it("Claude y OpenAI piden stream: true", () => {
    for (const provider of ["claude", "openai"]) {
      const body = {};
      streamRequest(provider, new URL("https://x.example/v1"), body);
      expect(body.stream).toBe(true);
    }
  });
});

describe("collectStream", () => {
  const geminiEvents = [
    { candidates: [{ content: { parts: [{ text: "Hola" }] } }] },
    { candidates: [{ content: { parts: [{ text: ", mundo" }] }, finishReason: "STOP" }], usageMetadata: { totalTokenCount: 9 } },
  ];
  const sseText = geminiEvents.map((event) => "data: " + JSON.stringify(event) + "\r\n\r\n").join("");

  it("arma Gemini igual aunque los trozos corten eventos y líneas por la mitad", async () => {
    for (const sizes of [[1], [3, 7], [sseText.length]]) {
      const result = await collectStream("gemini", chunked(sseText, sizes));
      expect(result.candidates[0].content.parts).toEqual([{ text: "Hola, mundo" }]);
      expect(result.usageMetadata.totalTokenCount).toBe(9);
    }
  });

  it("conserva partes que no son texto (por ejemplo, llamadas a funciones)", async () => {
    const text = "data: " + JSON.stringify({ candidates: [{ content: { parts: [{ functionCall: { name: "f" } }] }, finishReason: "STOP" }] }) + "\n\n";
    const result = await collectStream("gemini", chunked(text, [5]));
    expect(result.candidates[0].content.parts).toEqual([{ functionCall: { name: "f" } }]);
  });

  it("un error de Gemini en medio del stream se devuelve con su código", async () => {
    const text = "data: " + JSON.stringify({ error: { code: 503, message: "saturado" } }) + "\n\n";
    expect(await collectStream("gemini", chunked(text, [4]))).toEqual({ error: { message: "saturado" }, contraplanoStatus: 503 });
  });

  it("OpenAI sin response.completed avisa que se cortó", async () => {
    const text = "data: " + JSON.stringify({ type: "response.output_text.delta", delta: "x" }) + "\n\n";
    expect((await collectStream("openai", chunked(text, [10]))).contraplanoStatus).toBe(502);
  });

  it("OpenAI response.failed llega como error", async () => {
    const text = "data: " + JSON.stringify({ type: "response.failed", response: { error: { message: "falló" } } }) + "\n\n";
    expect(await collectStream("openai", chunked(text, [10]))).toEqual({ error: { message: "falló" }, contraplanoStatus: 500 });
  });

  it("Claude sin message_stop avisa que se cortó", async () => {
    const text = "data: " + JSON.stringify({ type: "message_start", message: { content: [] } }) + "\n\n";
    expect((await collectStream("claude", chunked(text, [10]))).contraplanoStatus).toBe(502);
  });
});

describe("keepAlive", () => {
  const ctx = () => ({ waitUntil: () => {} });

  it("responde 200 al instante y deja el JSON después de los espacios", async () => {
    const response = keepAlive(Promise.resolve(new Response(JSON.stringify({ ok: 1 }), { headers: { "Content-Type": "application/json" } })), ctx(), "gemini");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-transform");
    const text = await response.text();
    expect(text.startsWith(" ")).toBe(true);
    expect(JSON.parse(text)).toEqual({ ok: 1 });
  });

  it("si la llamada falla por red, responde un error 502 legible", async () => {
    const response = keepAlive(Promise.reject(new Error("red")), ctx(), "claude");
    expect(JSON.parse(await response.text())).toEqual({ error: { message: "El intermediario no pudo completar la llamada." }, contraplanoStatus: 502 });
  });
});

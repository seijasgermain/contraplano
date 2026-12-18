// Caracterización: el intermediario añade la clave, solo permite rutas conocidas y
// arma de nuevo las respuestas en streaming (protección contra el error 524).
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../worker/index.js";
import { ORIGIN, SECRETS, appRequest, expectNoSecrets, jsonResponse, makeCtx, makeEnv, mockUpstream, sse } from "./helpers.js";

afterEach(() => vi.unstubAllGlobals());

const call = async (request, env = makeEnv()) => worker.fetch(request, env, makeCtx());
const GEMINI = "/api/ai/gemini/v1beta/models/gemini-3.6-flash:generateContent";

describe("rutas permitidas", () => {
  it("una ruta desconocida da 404", async () => {
    mockUpstream();
    expect((await call(await appRequest("/api/ai/gemini/v1beta/models/x:countTokens", { method: "POST", body: {} }))).status).toBe(404);
    expect((await call(await appRequest("/api/ai/otro/v1/x"))).status).toBe(404);
  });

  it("un método equivocado da 405", async () => {
    mockUpstream();
    expect((await call(await appRequest(GEMINI))).status).toBe(405);
  });

  it("sin la clave guardada da 412 con el nombre del servicio", async () => {
    mockUpstream();
    const response = await call(await appRequest(GEMINI, { method: "POST", body: {} }), makeEnv({ GEMINI_API_KEY: "" }));
    expect(response.status).toBe(412);
    expect((await response.json()).error.message).toContain("gemini");
  });

  it("un modelo de WaveSpeed no permitido da 404", async () => {
    mockUpstream();
    expect((await call(await appRequest("/api/ai/wavespeed/api/v3/otro/modelo", { method: "POST", body: {} }))).status).toBe(404);
  });
});

describe("Gemini", () => {
  it("pide streaming con la clave en el encabezado y arma una respuesta normal", async () => {
    const { calls } = mockUpstream(() => sse([
      { candidates: [{ content: { parts: [{ text: "pensando…", thought: true }] } }] },
      { candidates: [{ content: { parts: [{ text: "{\"ok\":" }] }, groundingMetadata: { webSearchQueries: ["a"], groundingChunks: [{ web: { uri: "https://uno" } }] } }] },
      { candidates: [{ content: { parts: [{ text: "true}" }] }, finishReason: "STOP", groundingMetadata: { groundingChunks: [{ web: { uri: "https://uno" } }, { web: { uri: "https://dos" } }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } },
    ]));
    const body = { contents: [{ parts: [{ text: "hola" }] }], generationConfig: { thinkingConfig: { thinkingBudget: 100 } } };
    const response = await call(await appRequest(GEMINI + "?key=no-debe-pasar", { method: "POST", body }));
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text.startsWith(" ")).toBe(true);
    expectNoSecrets(text);
    const data = JSON.parse(text);
    expect(data.candidates[0].content.parts).toEqual([{ text: "{\"ok\":true}" }]);
    expect(data.candidates[0].finishReason).toBe("STOP");
    expect(data.candidates[0].groundingMetadata.groundingChunks).toHaveLength(2);
    expect(data.candidates[0].groundingMetadata.webSearchQueries).toEqual(["a"]);
    expect(data.usageMetadata.promptTokenCount).toBe(10);

    const upstream = calls[0];
    expect(upstream.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:streamGenerateContent?alt=sse");
    expect(upstream.headers.get("x-goog-api-key")).toBe(SECRETS.GEMINI_API_KEY);
    expect(JSON.parse(upstream.body).generationConfig.thinkingConfig.includeThoughts).toBe(true);
  });

  it("un error de Gemini llega en el cuerpo con contraplanoStatus", async () => {
    mockUpstream(() => jsonResponse({ error: { message: "cuota agotada", code: 429 } }, 429));
    const data = JSON.parse(await (await call(await appRequest(GEMINI, { method: "POST", body: { contents: [] } }))).text());
    expect(data.contraplanoStatus).toBe(429);
    expect(data.error.message).toBe("cuota agotada");
  });

  it("un error sin JSON solo pasa el código", async () => {
    mockUpstream(() => new Response("<html>caído</html>", { status: 503 }));
    const data = JSON.parse(await (await call(await appRequest(GEMINI, { method: "POST", body: { contents: [] } }))).text());
    expect(data).toEqual({ error: { message: "" }, contraplanoStatus: 503 });
  });

  it("un stream cortado avisa con 502", async () => {
    mockUpstream(() => sse([{ candidates: [{ content: { parts: [] } }] }]));
    const data = JSON.parse(await (await call(await appRequest(GEMINI, { method: "POST", body: { contents: [] } }))).text());
    expect(data.contraplanoStatus).toBe(502);
  });

  it("rechaza un cuerpo que no es JSON", async () => {
    mockUpstream();
    expect((await call(await appRequest(GEMINI, { method: "POST", body: "no es json" }))).status).toBe(400);
  });
});

describe("Claude", () => {
  it("arma el mensaje completo desde el stream", async () => {
    const { calls } = mockUpstream(() => sse([
      { type: "message_start", message: { id: "m1", model: "claude-opus-5-5", role: "assistant", content: [], usage: { input_tokens: 12 } } },
      { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
      { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Hola " } },
      { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Belkis" } },
      { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 3 } },
      { type: "message_stop" },
    ]));
    const response = await call(await appRequest("/api/ai/claude/v1/messages", { method: "POST", body: { model: "claude-opus-5-5", messages: [] }, headers: { "anthropic-version": "2023-06-01" } }));
    const data = JSON.parse(await response.text());
    expect(data.content).toEqual([{ type: "text", text: "Hola Belkis" }]);
    expect(data.stop_reason).toBe("end_turn");
    expect(data.usage).toEqual({ input_tokens: 12, output_tokens: 3 });
    expect(calls[0].headers.get("x-api-key")).toBe(SECRETS.ANTHROPIC_API_KEY);
    expect(calls[0].headers.get("anthropic-version")).toBe("2023-06-01");
    expect(JSON.parse(calls[0].body).stream).toBe(true);
  });

  it("traduce el tipo de error a un código", async () => {
    mockUpstream(() => sse([{ type: "error", error: { type: "overloaded_error", message: "ocupado" } }]));
    const data = JSON.parse(await (await call(await appRequest("/api/ai/claude/v1/messages", { method: "POST", body: { messages: [] } }))).text());
    expect(data).toEqual({ error: { message: "ocupado" }, contraplanoStatus: 529 });
  });
});

describe("OpenAI", () => {
  it("devuelve la respuesta final del stream", async () => {
    const { calls } = mockUpstream(() => sse([
      { type: "response.output_text.delta", delta: "x" },
      { type: "response.completed", response: { id: "r1", output_text: "listo", usage: { input_tokens: 1, output_tokens: 1 } } },
      "[DONE]",
    ]));
    const data = JSON.parse(await (await call(await appRequest("/api/ai/openai/v1/responses", { method: "POST", body: { model: "gpt", input: "hola" } }))).text());
    expect(data.output_text).toBe("listo");
    expect(calls[0].headers.get("Authorization")).toBe("Bearer " + SECRETS.OPENAI_API_KEY);
  });
});

describe("otros servicios", () => {
  it("YouTube usa su clave y, si no hay, la de Gemini", async () => {
    const { calls } = mockUpstream(() => jsonResponse({ items: [] }));
    await call(await appRequest("/api/ai/youtube/youtube/v3/videos?id=abc&part=statistics"));
    expect(calls[0].url).toBe("https://www.googleapis.com/youtube/v3/videos?id=abc&part=statistics");
    expect(calls[0].headers.get("x-goog-api-key")).toBe(SECRETS.YOUTUBE_API_KEY);
    await call(await appRequest("/api/ai/youtube/youtube/v3/search?q=x"), makeEnv({ YOUTUBE_API_KEY: "" }));
    expect(calls[1].headers.get("x-goog-api-key")).toBe(SECRETS.GEMINI_API_KEY);
  });

  it("ElevenLabs deja ver el costo en caracteres", async () => {
    mockUpstream(() => new Response("audio", { headers: { "Content-Type": "audio/mpeg", "character-cost": "42", "x-otro": "no" } }));
    const response = await call(await appRequest("/api/ai/elevenlabs/v1/text-to-speech/abcdefgh12", { method: "POST", body: { text: "hola" } }));
    expect(response.headers.get("character-cost")).toBe("42");
    expect(response.headers.get("x-otro")).toBeNull();
    expect(response.headers.get("Content-Type")).toBe("audio/mpeg");
  });

  it("Deezer no lleva clave", async () => {
    const { calls } = mockUpstream(() => jsonResponse({ data: [] }));
    await call(await appRequest("/api/ai/deezer/search/track?q=love"));
    expect(calls[0].url).toBe("https://api.deezer.com/search/track?q=love");
    expect([...calls[0].headers.keys()]).not.toContain("authorization");
  });

  it("la muestra de Deezer solo se baja de sus servidores de audio", async () => {
    mockUpstream((request) => request.url.includes("/track/") ? jsonResponse({ preview: "https://malo.example/x.mp3" }) : new Response("audio"));
    expect((await call(await appRequest("/api/ai/deezer/preview/123"))).status).toBe(404);
    vi.unstubAllGlobals();
    mockUpstream((request) => request.url.includes("/track/") ? jsonResponse({ preview: "https://cdnt-preview.dzcdn.net/x.mp3" }) : new Response("audio", { headers: { "Content-Type": "audio/mpeg" } }));
    const response = await call(await appRequest("/api/ai/deezer/preview/123"));
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("audio");
  });

  it("el archivo de WaveSpeed se baja desde la URL de su propio resultado", async () => {
    mockUpstream((request) => request.url.endsWith("/result")
      ? jsonResponse({ data: { status: "completed", outputs: ["https://cdn.wavespeed.ai/salida.png"] } })
      : new Response("png", { headers: { "Content-Type": "application/octet-stream" } }));
    const response = await call(await appRequest("/api/ai/wavespeed/media/abcdef123/0"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
  });

  it("WaveSpeed sin archivo listo da 404", async () => {
    mockUpstream(() => jsonResponse({ data: { status: "processing", outputs: [] } }));
    expect((await call(await appRequest("/api/ai/wavespeed/media/abcdef123/0"))).status).toBe(404);
  });

  it("WaveSpeed recibe su clave como Bearer", async () => {
    const { calls } = mockUpstream(() => jsonResponse({ data: { id: "p1" } }));
    await call(await appRequest("/api/ai/wavespeed/api/v3/sand-ai/magi-2/image-to-video", { method: "POST", body: { image: "x" } }));
    expect(calls[0].headers.get("Authorization")).toBe("Bearer " + SECRETS.WAVESPEED_API_KEY);
  });
});

describe("Sand AI por lote", () => {
  it("solo deja pasar sus rutas, con su clave como Bearer", async () => {
    const { calls } = mockUpstream(() => jsonResponse({ id: "lote1", status: "running" }));
    expect((await call(await appRequest("/api/ai/sand/v2/generations", { method: "POST", body: {} }))).status).toBe(404);
    expect((await call(await appRequest("/api/ai/sand/v1/assets", { method: "POST", body: {} }))).status).toBe(404);
    const response = await call(await appRequest("/api/ai/sand/v2/batches/lote1"));
    expect(response.status).toBe(200);
    expect(calls.at(-1).url).toBe("https://api.sand.ai/v2/batches/lote1");
    expect(calls.at(-1).headers.get("Authorization")).toBe("Bearer " + SECRETS.SAND_API_KEY);
  });

  it("sin clave de Sand AI da 412", async () => {
    mockUpstream();
    expect((await call(await appRequest("/api/ai/sand/v1/balance"), makeEnv({ SAND_API_KEY: "" }))).status).toBe(412);
  });

  it("el video se baja desde la URL de la propia generación", async () => {
    mockUpstream((request) => request.url.includes("/v2/generations/")
      ? jsonResponse({ id: "99", status: "succeeded", output: { videoUrl: "https://cdn.sand.ai/v.mp4" } })
      : new Response("mp4"));
    const response = await call(await appRequest("/api/ai/sand/media/99"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("video/mp4");
    expect(await response.text()).toBe("mp4");
  });

  it("en staging (simulado) el lote termina al instante sin salir a internet", async () => {
    const { calls } = mockUpstream();
    const env = makeEnv({ SIMULADO: "si" });
    const form = new FormData();
    form.append("file", new Blob([JSON.stringify({ custom_id: "t1-1", body: { duration: 8, aspectRatio: "9:16" } }) + "\n"]), "t.jsonl");
    form.append("completionWindow", "24h");
    const crear = new Request(ORIGIN + "/api/ai/sand/v2/batches", { method: "POST", body: form, headers: (await appRequest("/x")).headers });
    const lote = await (await call(crear, env)).json();
    expect(lote.id).toBe("simlote-v-t1-1");
    expect((await (await call(await appRequest("/api/ai/sand/v2/batches/" + lote.id), env)).json()).status).toBe("finished");
    const linea = JSON.parse(await (await call(await appRequest("/api/ai/sand/v2/batches/" + lote.id + "/result"), env)).text());
    expect(linea).toMatchObject({ custom_id: "t1-1", status: "succeeded" });
    expect(linea.task_id).toMatch(/^sim-vid-v-/);
    expect(calls.filter((c) => c.url.includes("sand.ai"))).toEqual([]);
  });

  it("sin video listo da 404", async () => {
    mockUpstream(() => jsonResponse({ id: "99", status: "processing", output: null }));
    expect((await call(await appRequest("/api/ai/sand/media/99"))).status).toBe(404);
  });
});

describe("staging se instala con otro nombre e ícono", () => {
  const assets = { fetch: async (request) => {
    const ruta = new URL(request.url).pathname;
    if (ruta === "/manifest.webmanifest") return new Response(JSON.stringify({ name: "Contraplano — Planificador de video", short_name: "Contraplano", icons: [{ src: "icons/icon-192.png" }] }));
    return new Response(ruta);
  } };
  it("cambia nombre, id e íconos solo en staging", async () => {
    const staging = await (await worker.fetch(new Request(ORIGIN + "/manifest.webmanifest"), makeEnv({ ENTORNO: "staging", ASSETS: assets }), makeCtx())).json();
    expect(staging).toMatchObject({ short_name: "CP Staging", id: "./?app=staging", icons: [{ src: "icons/staging/icon-192.png" }] });
    expect(await (await worker.fetch(new Request(ORIGIN + "/icons/apple-touch-icon.png"), makeEnv({ ENTORNO: "staging", ASSETS: assets }), makeCtx())).text()).toBe("/icons/staging/apple-touch-icon.png");
    const prod = await (await worker.fetch(new Request(ORIGIN + "/manifest.webmanifest"), makeEnv({ ASSETS: assets }), makeCtx())).json();
    expect(prod.short_name).toBe("Contraplano");
  });
});

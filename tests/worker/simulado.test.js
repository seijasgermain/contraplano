import { describe, expect, it } from "vitest";
import { archivoDeTrabajo, datosDeIA, idDeTrabajo, indicesDelPedido, leerPedidoIA, rellenar, respuestaDeIA, segundosDeAudio, wavDeTono } from "../../worker/dominio/simulado.js";

const shape = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const list = (items) => ({ type: "array", items, minItems: 1 });
const s = { type: "string" };

describe("modo simulado: IA", () => {
  it("la voz en off continua: un párrafo cada tres cortes, en español e inglés", () => {
    const esquema = { type: "object", properties: { paragraphs: { type: "array", items: { type: "object", properties: { cut: { type: "integer" }, es: { type: "string" }, en: { type: "string" } } } } } };
    const texto = JSON.stringify({ cortes: [1, 2, 3, 4, 5].map((index) => ({ index })) });
    const datos = datosDeIA(esquema, texto);
    expect(datos.paragraphs.map((p) => p.cut)).toEqual([1, 4]);
    expect(datos.paragraphs[0].es).toContain("corte 1");
  });
  it("lee los índices de cortes del pedido", () => {
    expect(indicesDelPedido('[{"index":3,"escena":1},{\\"index\\":5},{"index":3}]')).toEqual([3, 5]);
  });

  it("guion: una escena por sección de la canción, cortes en orden", () => {
    const esquema = shape({ chapters: list(shape({ title: s })), cuts: list(shape({ chapter: { type: "integer" } })) });
    const texto = "Propón un videoclip\n" + JSON.stringify({ analisisMusical: { sections: [{ start: 0, end: 8, vocals: false }, { start: 8, end: 16, vocals: true }] } });
    const plan = datosDeIA(esquema, texto);
    expect(plan.chapters).toHaveLength(2);
    expect(plan.cuts.map((c) => c.chapter)).toEqual([0, 0, 1, 1]);
    expect(plan.cuts[2].lipsync).toBe(true);
    // Narrativo: cortes de unos 4 s según la duración pedida (8 min no son 6 cortes de 80 s).
    const largo = datosDeIA(esquema, "narrativo\n" + JSON.stringify({ relato: "x", segundos: 480 }));
    expect(largo.chapters).toHaveLength(10);
    expect(largo.cuts).toHaveLength(120);
    expect(datosDeIA(esquema, "narrativo").cuts.length).toBeGreaterThanOrEqual(12);
  });

  it("prompts: uno por cada corte pedido", () => {
    const esquema = shape({ cuts: list(shape({ index: { type: "integer" }, image: s, video: s, inicio: s })) });
    const r = datosDeIA(esquema, '{"cortes":[{"index":4,"escena":1},{"index":7,"escena":2}]}');
    expect(r.cuts.map((c) => c.index)).toEqual([4, 7]);
    expect(r.cuts[0].image).toContain("simulado");
  });

  it("análisis de la canción dentro de su duración", () => {
    const r = datosDeIA(shape({ bpm: { type: "number" }, sections: list(shape({ start: { type: "number" } })) }), "Escucha la canción completa de 200 segundos.");
    expect(r.sections.map((x) => x.start)).toEqual([0, 50, 100, 150]);
  });

  it("lo que no reconoce lo rellena según el esquema", () => {
    expect(rellenar(shape({ a: s, n: { type: "integer" }, l: { type: "array", items: s, minItems: 2 }, e: { enum: ["x", "y"] } }))).toMatchObject({ n: 1, e: "x" });
    expect(rellenar({ type: "array", items: s, minItems: 2 })).toHaveLength(2);
  });

  it("lee el esquema y el texto de cada proveedor y responde con su forma, sin tokens", () => {
    const esquema = { type: "object" };
    expect(leerPedidoIA("gemini", { contents: [{ parts: [{ text: "hola" }] }], generationConfig: { responseJsonSchema: esquema } })).toEqual({ esquema, texto: "hola" });
    expect(leerPedidoIA("claude", { messages: [{ content: [{ type: "text", text: "hola" }] }], output_config: { format: { schema: esquema } } })).toEqual({ esquema, texto: "hola" });
    expect(leerPedidoIA("openai", { input: [{ content: [{ type: "input_text", text: "hola" }] }], text: { format: { schema: esquema } } })).toEqual({ esquema, texto: "hola" });
    expect(respuestaDeIA("gemini", { a: 1 }).usageMetadata.promptTokenCount).toBe(0);
    expect(JSON.parse(respuestaDeIA("claude", { a: 1 }).content[0].text)).toEqual({ a: 1 });
  });
});

describe("modo simulado: medios", () => {
  it("el id del trabajo dice si es imagen o video y su formato", () => {
    const img = idDeTrabajo("/api/v3/google/nano-banana-2.1/edit", { aspect_ratio: "9:16" }, () => 0.5);
    expect(img).toMatch(/^sim-img-v-/);
    expect(archivoDeTrabajo(img)).toEqual({ ruta: "/simulado/imagen-9x16.png", mime: "image/png" });
    expect(archivoDeTrabajo(idDeTrabajo("/api/v3/sand-ai/magi-2/image-to-video", {}))).toEqual({ ruta: "/simulado/video-16x9.mp4", mime: "video/mp4" });
  });

  it("audio: duración pedida y WAV válido", () => {
    expect(segundosDeAudio("/v1/sound-generation", { duration_seconds: 5 })).toBe(5);
    expect(segundosDeAudio("/v1/music", { music_length_ms: 20000 })).toBe(20);
    expect(segundosDeAudio("/v1/text-to-speech/x", { text: "a".repeat(150) })).toBe(10);
    const wav = wavDeTono(1);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe("RIFF");
    expect(wav.length).toBe(44 + 32000);
  });
});

describe("modo simulado: búsqueda por BPM", async () => {
  const { cancionesDeEjemplo, youtubeDeEjemplo } = await import("../../worker/dominio/simulado.js");
  it("cinco canciones al tempo pedido, marcadas como simuladas", () => {
    const { songs } = cancionesDeEjemplo("Busca en Google canciones famosas ... cuyo tempo sea 140 BPM. También");
    expect(songs).toHaveLength(5);
    expect(songs.every((song) => Math.abs(song.bpm - 140) < 3 && song.reason.includes("simulado"))).toBe(true);
  });
  it("YouTube encuentra el video de cada canción con más de 10 millones de vistas", () => {
    const [song] = cancionesDeEjemplo("cuyo tempo sea 100 BPM").songs;
    const { items: [hit] } = youtubeDeEjemplo("/youtube/v3/search", new URLSearchParams({ q: song.artist + " " + song.title + " official video" }));
    const { items: [video] } = youtubeDeEjemplo("/youtube/v3/videos", new URLSearchParams({ id: hit.id.videoId }));
    expect(video.snippet.title).toContain(song.title);
    expect(Number(video.statistics.viewCount)).toBeGreaterThan(10000000);
  });
  it("con búsqueda en Google la respuesta de Gemini dice que buscó", () => {
    expect(respuestaDeIA("gemini", {}, true).candidates[0].groundingMetadata.webSearchQueries).toHaveLength(1);
    expect(respuestaDeIA("gemini", {}).candidates[0].groundingMetadata).toBeUndefined();
  });
});

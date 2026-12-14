import { describe, expect, it, vi } from "vitest";
import { crearDeezer, crearGetSongBpm, crearYouTube, tempoItems, youtubeError } from "../../src/proveedores/musica.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("YouTube", () => {
  it("con clave propia va directo con la cabecera de Google", async () => {
    const pedir = vi.fn(async () => json({ items: [] }));
    const yt = crearYouTube({ clave: () => "K", enNube: () => true, pedir });
    expect(await yt("videos", { id: "a" })).toEqual({ items: [] });
    expect(pedir.mock.calls[0][0]).toBe("https://www.googleapis.com/youtube/v3/videos?id=a");
    expect(pedir.mock.calls[0][1].headers).toEqual({ "x-goog-api-key": "K" });
  });

  it("sin clave usa la nube y no manda ninguna clave", async () => {
    const pedir = vi.fn(async () => json({}));
    await crearYouTube({ clave: () => "", enNube: () => true, pedir })("search", { q: "x" });
    expect(pedir.mock.calls[0][0]).toBe("/api/ai/youtube/youtube/v3/search?q=x");
    expect(pedir.mock.calls[0][1].headers).toEqual({ "X-Contraplano": "1" });
  });

  it("explica la cuota agotada, la API apagada y la clave de Gemini", async () => {
    const pedir = vi.fn(async () => json({ error: { errors: [{ reason: "quotaExceeded" }] } }, 403));
    await expect(crearYouTube({ clave: () => "K", enNube: () => false, pedir })("videos", {})).rejects.toThrow("cuota gratis");
    expect(youtubeError(403, { details: [{ reason: "SERVICE_DISABLED" }] }, true)).toContain("no está habilitada");
    expect(youtubeError(400, null, false)).toContain("YOUTUBE_API_KEY");
    expect(youtubeError(400, null, true)).toContain("Clave de YouTube");
    expect(youtubeError(503, null, true)).toContain("no respondió bien");
  });

  it("sin red lo dice", async () => {
    const yt = crearYouTube({ clave: () => "K", enNube: () => false, pedir: async () => { throw new TypeError("x"); } });
    await expect(yt("videos", {})).rejects.toThrow("No se pudo conectar con YouTube");
  });
});

describe("Deezer", () => {
  it("consulta por la nube y reintenta si Deezer limita (código 4)", async () => {
    const respuestas = [json({ error: { code: 4 } }), json({ data: [1] })];
    const pedir = vi.fn(async () => respuestas.shift());
    const esperar = vi.fn(async () => {});
    expect(await crearDeezer({ pedir, esperar })("/search/track", { q: "pop" })).toEqual({ data: [1] });
    expect(pedir.mock.calls[0][0]).toBe("/api/ai/deezer/search/track?q=pop");
    expect(esperar).toHaveBeenCalledWith(5500);
  });

  it("tras tres límites seguidos pide esperar un minuto", async () => {
    const pedir = vi.fn(async () => json({ error: { code: 4 } }));
    await expect(crearDeezer({ pedir, esperar: async () => {} })("/x")).rejects.toThrow("demasiadas consultas");
    expect(pedir).toHaveBeenCalledTimes(3);
  });

  it("errores: de la nube, de Deezer y sin red", async () => {
    await expect(crearDeezer({ pedir: async () => json({ error: { message: "No permitido" } }, 403) })("/x")).rejects.toThrow("No permitido");
    await expect(crearDeezer({ pedir: async () => json({ error: { code: 800, message: "no data" } }) })("/x")).rejects.toThrow("Deezer · no data");
    await expect(crearDeezer({ pedir: async () => { throw new TypeError(); } })("/x")).rejects.toThrow("No se pudo consultar Deezer.");
  });

  it("devuelve el audio de la muestra como blob", async () => {
    const blob = await crearDeezer({ pedir: async () => new Response("mp3") })("/preview/1", {}, "blob");
    expect(await blob.text()).toBe("mp3");
  });
});

describe("GetSongBPM", () => {
  it("lee la lista venga como lista u objeto", () => {
    expect(tempoItems({ tempo: [{ a: 1 }] })).toEqual([{ a: 1 }]);
    expect(tempoItems({ search: { x: { a: 2 } } })).toEqual([{ a: 2 }]);
    expect(tempoItems(null)).toEqual([]);
  });

  it("consulta por la nube y explica la clave faltante o rechazada", async () => {
    const pedir = vi.fn(async () => json({ tempo: [{ song_id: "1" }] }));
    expect(await crearGetSongBpm({ pedir })(88)).toEqual([{ song_id: "1" }]);
    expect(pedir.mock.calls[0][0]).toBe("/api/ai/getsongbpm/tempo/?bpm=88&limit=250");
    await expect(crearGetSongBpm({ pedir: async () => json({}, 412) })(88)).rejects.toThrow("GETSONGBPM_API_KEY, tipo Secret");
    await expect(crearGetSongBpm({ pedir: async () => json({}, 403) })(88)).rejects.toThrow("rechazó la clave");
    expect(await crearGetSongBpm({ pedir: async () => json({}, 500) })(88, { tolerar: true })).toBeNull();
  });
});

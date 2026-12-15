// Proyecto guardado (src/dominio/proyecto.js): música, audio narrado, historial y gastos.
import { describe, expect, it } from "vitest";
import { restoreAiUsage, restoreAudio, restoreHistory, restoreMusic, safeMusicReference, tempoSource } from "../../src/dominio/proyecto.js";

const AT = "2026-12-13T10:00:00.000Z";

describe("música", () => {
  const song = { name: "tema.mp3", duration: 180, size: 1000, signature: "s1", driveId: "abc", library: true };

  it("guarda canción, tempo de esa misma canción, fragmento y ajustes de voz válidos", () => {
    const music = restoreMusic({
      song, bpm: 88, bpmSource: "audio", offset: 5000,
      tempo: { signature: "s1", bpm: 88, options: [44, 176, 0, 88] },
      clip: { start: 30, length: 30 },
      voiceTrim: { "4@16.00": { before: -10, after: 2.04 }, "malo": { before: 1, after: 1 } },
      analysis: { sections: [{ start: 0, name: "Intro" }] },
    });
    expect(music.song).toEqual({ name: "tema.mp3", duration: 180, size: 1000, signature: "s1", driveId: "abc", library: true });
    expect(music.tempo).toEqual({ signature: "s1", bpm: 88, options: [44, 176, 88] });
    expect(music.offset).toBe(900);
    expect(music.clip).toEqual({ start: 30, length: 30 });
    expect(music.voiceTrim).toEqual({ "4@16.00": { before: -3, after: 2 } });
    expect(music.analysis.sections[0].end).toBe(180);
  });

  it("el tempo de otra canción no se mezcla", () => {
    expect(restoreMusic({ song, tempo: { signature: "otra", bpm: 90 } }).tempo).toBeNull();
    expect(restoreMusic(null).song).toBeNull();
  });

  it("una recomendación sin fuente real o con pocas vistas se descarta (nada inventado)", () => {
    const buena = { title: "Tema", youtube: "https://youtu.be/abcdefghijk", source: "https://tunebat.com/Info/x", bpm: 88, views: 20000000 };
    expect(safeMusicReference(buena)).toMatchObject({ bpm: 88, youtube: "https://www.youtube.com/watch?v=abcdefghijk" });
    expect(safeMusicReference({ ...buena, views: 5000 })).toBeNull();
    expect(safeMusicReference({ ...buena, source: "https://inventado.com/x" })).toBeNull();
    expect(tempoSource("https://www.google.com/search?q=bpm")).toContain("google.com/search");
  });
});

describe("audio narrado", () => {
  it("conserva modos, voces, plan y audios válidos", () => {
    const audio = restoreAudio({
      langs: { es: { mode: "record" }, en: { mode: "eleven", voiceId: "abcdEFGH1234", voiceName: "Ana" } },
      plan: { revision: 2, at: AT, soundtrack: "piano", cuts: [{ index: 1, sfx: "olas", loop: true, es: "Hola" }, { index: 0 }] },
      clips: { "narr:en:1": { source: "eleven", hash: "h", duration: 3.456, mime: "audio/mpeg", driveId: "d1" }, "otro": {} },
    });
    expect(audio.langs.en).toEqual({ mode: "eleven", voiceId: "abcdEFGH1234", voiceName: "Ana" });
    expect(audio.plan.cuts).toEqual([{ index: 1, sfx: "olas", loop: true, music: "", musicPrompt: "", mood: "", es: "Hola", en: "" }]);
    expect(Object.keys(audio.clips)).toEqual(["narr:en:1"]);
    expect(audio.clips["narr:en:1"].duration).toBe(3.46);
    expect(restoreAudio([]).plan).toEqual(restoreAudio(null).plan);
  });
});

describe("historial y gastos", () => {
  it("historial: solo entradas con fecha y texto, máximo 500", () => {
    const raw = Array.from({ length: 510 }, (_, i) => ({ at: AT, text: "acción " + i }));
    raw.push({ at: "no", text: "x" }, { at: AT, text: "  " });
    const out = restoreHistory(raw);
    expect(out).toHaveLength(500);
    expect(out.at(-1).text).toBe("acción 509");
  });

  it("gastos: proveedores conocidos y unidades de WaveSpeed y ElevenLabs", () => {
    const out = restoreAiUsage([
      { at: AT, provider: "gemini", model: "gemini-3.8-flash", input: 10.4, output: -3, cost: 0.01 },
      { at: AT, provider: "wavespeed", model: "magi-2", unit: "segundos", cost: 0.4 },
      { at: AT, provider: "elevenlabs", model: "eleven_v4", credits: 120.6 },
      { at: AT, provider: "otro", model: "x" },
    ]);
    expect(out.map(u => u.provider)).toEqual(["gemini", "wavespeed", "elevenlabs"]);
    expect(out[0]).toMatchObject({ input: 10, output: 0, cost: 0.01, purpose: "Consulta de IA" });
    expect(out[1].unit).toBe("segundos");
    expect(out[2]).toMatchObject({ unit: "caracteres", credits: 121, cost: null });
  });
});

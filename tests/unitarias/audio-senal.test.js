// Señal de audio (src/dominio/audio.js): FFT, autocorrelación, envolvente y nivel de la voz, y el guion de audio.
import { describe, expect, it } from "vitest";
import { clipExtension, clipLabel, formattedAudio, narrationScript, tempoAutocorr, tempoFft, voiceEnvelope, voiceLevels, voiceLoudness } from "../../src/dominio/audio.js";

// Pista falsa con la forma de un AudioBuffer: un tono de 1 s de silencio y 1 s de voz.
const pista = (rate = 1000) => {
  const data = new Float32Array(rate * 2);
  for (let i = rate; i < rate * 2; i++) data[i] = Math.sin(i / 3) * 0.5;
  return { sampleRate: rate, length: data.length, duration: 2, numberOfChannels: 1, getChannelData: () => data };
};

describe("tempo", () => {
  it("tempoFft encuentra la frecuencia de un seno", () => {
    const n = 64, re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.cos(2 * Math.PI * 4 * i / n);
    tempoFft(re, im);
    const mag = Array.from(re, (r, i) => Math.hypot(r, im[i]));
    expect(mag.indexOf(Math.max(...mag.slice(0, n / 2)))).toBe(4);
  });

  it("tempoAutocorr marca el período de los golpes", () => {
    const onsets = Array.from({ length: 200 }, (_, i) => (i % 10 === 0 ? 1 : 0));
    const acf = tempoAutocorr(onsets, 30);
    expect(acf[10]).toBeGreaterThan(acf[7]);
    expect(acf[20]).toBeGreaterThan(acf[15]);
  });
});

describe("voz", () => {
  it("la envolvente se calcula una vez por pista", () => {
    const buffer = pista();
    const env = voiceEnvelope(buffer);
    expect(env.peaks.length).toBe(200);
    expect(env.peaks[50]).toBe(0);
    expect(env.peaks[150]).toBeGreaterThan(0.3);
    expect(voiceEnvelope(buffer)).toBe(env);
  });

  it("el nivel distingue silencio de voz", () => {
    const buffer = pista();
    expect(voiceLevels(buffer, 0, 0.1)).toHaveLength(5);
    expect(voiceLoudness(buffer, 0, 0.9)).toBe(0);
    expect(voiceLoudness(buffer, 1.1, 1.9)).toBeGreaterThan(0.2);
  });
});

describe("guion de audio", () => {
  const project = {
    plan: { title: "Mar", revision: 1, duration: 10, cuts: [{ index: 1, start: 0, end: 4 }, { index: 2, start: 4, end: 10 }] },
    audio: {
      plan: { revision: 0, soundtrack: "piano suave", cuts: [{ index: 1, es: "Hola", sfx: "olas", loop: true }, { index: 2, en: "Hi" }] },
      langs: { es: { mode: "record" }, en: { mode: "eleven", voiceName: "Ana" } },
    },
  };

  it("la narración lleva tiempos por corte", () => {
    expect(narrationScript(project, "es")).toBe("[00:00–00:04] Corte 01\nHola");
  });

  it("el texto completo avisa si el guion cambió", () => {
    const text = formattedAudio(project);
    expect(text).toContain("El guion cambió");
    expect(text).toContain("## Narración en inglés · ElevenLabs (Ana)");
    expect(text).toContain("- Corte 01 · 00:00–00:04 · en bucle · olas");
  });

  it("nombres de archivos de audio", () => {
    expect(clipExtension("audio/mpeg")).toBe("mp3");
    expect(clipExtension("audio/x-unknown")).toBe("audio");
    expect(clipLabel("music")).toBe("Música de fondo");
    expect(clipLabel("sfx:3")).toBe("Efecto del corte 03");
    expect(clipLabel("narr:en:12")).toBe("Narración EN del corte 12");
  });
});

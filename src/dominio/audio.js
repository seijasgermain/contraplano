// Audio: tempo (BPM) por autocorrelación y FFT, análisis de música y envolvente de la voz.
// Sacado de app.js sin cambiar el código (Etapa 4). Sin DOM ni estado: se prueba en tests/unitarias.
import { rangeOf, timecode } from "./tiempo.js";
import { pad2, plain } from "./texto.js";
import { sectionType } from "./secciones.js";

// ---------- Audio del video narrativo: narración ES/EN, música de fondo y efectos ----------
// ElevenLabs se usa solo a través del intermediario de Cloudflare: la clave ELEVENLABS_API_KEY nunca llega al navegador.
// Cada audio queda en memoria, en este navegador (IndexedDB) y en Drive (carpeta del proyecto › Audio).
export const AUDIO_LANGS = {
  es: { name: "Español", short: "ES", wps: 2.5 },
  en: { name: "Inglés", short: "EN", wps: 2.7 },
};
export const AUDIO_MODES = { record: "Grabarme", eleven: "ElevenLabs", off: "No usar" };

export const MAX_MUSIC_SECONDS = 900;

export function validMusicDuration(duration) {
  return Number.isFinite(duration) && duration >= 1 && duration <= MAX_MUSIC_SECONDS;
}

export function asBpm(value) {
  const bpm = Number(value);
  return Number.isFinite(bpm) && bpm >= 30 && bpm <= 300 ? Math.round(bpm * 10) / 10 : 0;
}

export function normalizeMusicAnalysis(raw, duration) {
  if (!raw || !validMusicDuration(duration) || !Array.isArray(raw.sections)) return null;
  const sections = raw.sections.filter(section => section && Number.isFinite(section.start) && section.start >= 0 && section.start < duration)
    .map(section => ({
      start: Math.min(duration - 0.1, Math.round(section.start * 10) / 10),
      name: plain(section.name) || "Sección musical",
      // Tipo fijo (intro, verso, coro…): lo sugiere Gemini o se deduce del nombre; se cambia con un clic.
      type: sectionType(section.type, section.name),
      energy: plain(section.energy),
      vocals: section.vocals === true,
    })).sort((a, b) => a.start - b.start)
    .filter((section, index, ordered) => index === 0 || section.start > ordered[index - 1].start).slice(0, 10);
  if (!sections.length) return null;
  sections[0].start = 0;
  return {
    description: plain(raw.description),
    bpm: asBpm(raw.bpm),
    sections: sections.map((section, index) => ({ ...section, end: sections[index + 1]?.start ?? duration })),
  };
}

// ---------- Tramo de voz de cada corte ----------
// El tramo es exacto al corte (inicio y fin del guion). Si ahí la voz sigue sonando, se avisa y se sugiere la pausa más
// cercana; la autora puede alargarlo o ajustarlo a mano (empezar antes o después, terminar antes o después).
export const VOICE_EDGE = { before: 1.2, after: 3, frame: 0.02, quiet: 0.16, min: -3, max: 6 };

export const tempoTwiddles = new Map();

export function tempoFft(re, im) {
  const n = re.length;
  if (!tempoTwiddles.has(n)) {
    const cos = new Float32Array(n / 2), sin = new Float32Array(n / 2);
    for (let k = 0; k < n / 2; k++) { cos[k] = Math.cos(-2 * Math.PI * k / n); sin[k] = Math.sin(-2 * Math.PI * k / n); }
    tempoTwiddles.set(n, [cos, sin]);
  }
  const [cosTable, sinTable] = tempoTwiddles.get(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const stride = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < size / 2; k++) {
        const cos = cosTable[k * stride], sin = sinTable[k * stride];
        const a = start + k, b = a + size / 2;
        const tr = re[b] * cos - im[b] * sin, ti = re[b] * sin + im[b] * cos;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
  }
}

export function tempoAutocorr(onsets, maxLag) {
  const n = onsets.length;
  const acf = new Float64Array(maxLag + 2);
  for (let lag = 0; lag <= maxLag + 1; lag++) {
    let sum = 0;
    for (let i = 0; i + lag < n; i++) sum += onsets[i] * onsets[i + lag];
    acf[lag] = sum / Math.max(1, n - lag);
  }
  return acf;
}

export function tempoAt(acf, lag) {
  const i = Math.floor(lag), t = lag - i;
  if (i + 1 >= acf.length) return 0;
  return acf[i] * (1 - t) + acf[i + 1] * t;
}

// Secciones del análisis recortadas al fragmento, con tiempos desde cero. Las que quedan de menos de 1,5 s se unen a la vecina.
export function clipAnalysis(analysis, range) {
  if (!analysis || !range) return analysis;
  const round = (value) => Math.round(value * 10) / 10;
  let sections = analysis.sections.filter(section => section.end > range.start + 0.05 && section.start < range.end - 0.05)
    .map(section => ({ ...section, start: round(Math.max(section.start, range.start) - range.start), end: round(Math.min(section.end, range.end) - range.start) }));
  const merged = [];
  for (const section of sections) {
    const previous = merged[merged.length - 1];
    if (previous && (section.end - section.start < 1.5 || previous.end - previous.start < 1.5)) {
      if (previous.end - previous.start < 1.5) merged[merged.length - 1] = { ...section, start: previous.start, vocals: section.vocals || previous.vocals };
      else previous.end = section.end;
    } else merged.push({ ...section });
  }
  sections = merged.length ? merged : [{ start: 0, end: range.length, name: "Fragmento", energy: "", vocals: true }];
  sections[0].start = 0;
  sections[sections.length - 1].end = range.length;
  return { ...analysis, sections };
}

// Deezer: catálogo público de canciones con su BPM (sin clave). Pasa por el intermediario porque Deezer no
// admite llamadas desde el navegador. Es el respaldo de la búsqueda web: su BPM sale de un análisis automático
// y se lee en la ficha de cada canción.
export const DEEZER_SPAN = 3;

export function countableBpm(value, bpm) {
  if (!value) return false;
  return Math.abs(value - bpm) <= DEEZER_SPAN || Math.abs(value - bpm * 2) <= DEEZER_SPAN * 2 || Math.abs(value - bpm / 2) <= DEEZER_SPAN / 2 + 0.5;
}

export const envelopeCache = new WeakMap();

// Pico de la voz cada 10 ms (se calcula una vez por pista) para dibujar la forma de onda.
export function voiceEnvelope(buffer) {
  if (envelopeCache.has(buffer)) return envelopeCache.get(buffer);
  const step = Math.max(1, Math.round(buffer.sampleRate / 100));
  const count = Math.ceil(buffer.length / step);
  const peaks = new Float32Array(count);
  for (let channel = 0; channel < Math.min(2, buffer.numberOfChannels); channel++) {
    const data = buffer.getChannelData(channel);
    for (let index = 0; index < count; index++) {
      let peak = peaks[index];
      const end = Math.min(buffer.length, (index + 1) * step);
      for (let sample = index * step; sample < end; sample += 2) {
        const value = Math.abs(data[sample]);
        if (value > peak) peak = value;
      }
      peaks[index] = peak;
    }
  }
  const sorted = Float32Array.from(peaks).sort();
  const result = { peaks, top: sorted[Math.floor(sorted.length * 0.995)] || 1 };
  envelopeCache.set(buffer, result);
  return result;
}

// Nivel de la voz cada 20 ms entre dos tiempos de la pista de voz (fuera de la pista cuenta como silencio).
export function voiceLevels(buffer, from, to) {
  const rate = buffer.sampleRate;
  const step = VOICE_EDGE.frame;
  const channels = Array.from({ length: Math.min(buffer.numberOfChannels, 2) }, (_, index) => buffer.getChannelData(index));
  const levels = [];
  for (let frame = 0, time = from; time < to - 1e-9; frame++, time = from + frame * step) {
    const first = Math.max(0, Math.floor(time * rate));
    const last = Math.min(buffer.length, Math.floor((time + step) * rate));
    let sum = 0, count = 0;
    for (const data of channels) for (let sample = first; sample < last; sample += 2) { sum += data[sample] * data[sample]; count += 1; }
    levels.push(count ? Math.sqrt(sum / count) : 0);
  }
  return levels;
}

export function voiceLoudness(buffer, from, to) {
  const levels = voiceLevels(buffer, Math.max(0, from), Math.min(buffer.duration, to)).sort((a, b) => a - b);
  return levels[Math.floor(levels.length * 0.9)] || 0;
}

export function clipExtension(mime) {
  if (/wav/.test(mime)) return "wav";
  if (/mpeg|mp3/.test(mime)) return "mp3";
  if (/ogg|opus/.test(mime)) return "ogg";
  if (/mp4|aac|m4a/.test(mime)) return "m4a";
  if (/webm/.test(mime)) return "webm";
  return "audio";
}

export function clipLabel(key) {
  if (key === "music") return "Música de fondo";
  const [kind, a, b] = key.split(":");
  if (kind === "music") return "Música desde el corte " + pad2(a);
  if (kind === "sfx") return "Efecto del corte " + pad2(a);
  if (kind === "line") return "Línea " + String(b).replace("l", "") + " del corte " + pad2(a);
  if (kind === "vo") return "Voz en off " + AUDIO_LANGS[a].short + " · párrafo " + String(b).replace("v", "");
  return "Narración " + AUDIO_LANGS[a].short + " del corte " + pad2(b);
}

export function narrationScript(project, lang) {
  return project.plan.cuts.map(cut => {
    const text = (project.audio.plan.cuts.find(item => item.index === cut.index)?.[lang] || "").trim();
    return text ? "[" + rangeOf(cut) + "] Corte " + pad2(cut.index) + "\n" + text : "";
  }).filter(Boolean).join("\n\n");
}

export function formattedAudio(project) {
  const audio = project.audio;
  const lines = ["# Audio · " + project.plan.title];
  if (audio.plan.revision !== project.plan.revision) lines.push("El guion cambió después de preparar este audio.");
  lines.push("## Música de fondo (Eleven Music · " + timecode(project.plan.duration) + ")", audio.plan.soundtrack || "Sin música de fondo.");
  for (const lang of Object.keys(AUDIO_LANGS)) {
    if (audio.langs[lang].mode === "off") continue;
    lines.push("## Narración en " + AUDIO_LANGS[lang].name.toLowerCase() + " · " + AUDIO_MODES[audio.langs[lang].mode] +
      (audio.langs[lang].mode === "eleven" && audio.langs[lang].voiceName ? " (" + audio.langs[lang].voiceName + ")" : ""), narrationScript(project, lang) || "Sin narración.");
  }
  lines.push("## Efectos por corte");
  for (const cut of project.plan.cuts) {
    const item = audio.plan.cuts.find(entry => entry.index === cut.index);
    if (item?.sfx) lines.push("- Corte " + pad2(cut.index) + " · " + rangeOf(cut) + (item.loop ? " · en bucle" : "") + " · " + item.sfx);
  }
  return lines.join("\n\n") + "\n";
}

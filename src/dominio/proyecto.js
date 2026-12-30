// Modelo del proyecto: valores vacíos y restauración segura de lo guardado.
// Sacado de app.js sin cambiar el código (Etapa 4). Sin DOM ni estado: se prueba en tests/unitarias.
import { AUDIO_LANGS, AUDIO_MODES, VOICE_EDGE, asBpm, normalizeMusicAnalysis, validMusicDuration } from "./audio.js";
import { REF_ROLES } from "./fichas.js";
import { ELEVEN_MODELS, PROVIDERS } from "./modelos.js";
import { leerLineas } from "./dialogo.js";
import { codedList, list, nameKey, namesIn, pickOne, plain, required, shortText } from "./texto.js";
import { fitDurations, tenths } from "./tiempo.js";
import { leerParrafos, modoNarracion } from "./voz-en-off.js";
import { leerMusicaDelPlan, musicaDelCorte, sentimiento } from "./musica.js";
import { RHYTHM_FEELS, VOCAL_STYLES, cleanFeels, cleanLabel, cleanSongFeel, tempoDelta } from "./referencias.js";
import { cleanComposition } from "./composicion.js";

// ---------- Estilo del video y datos del artista ----------
export const STYLE_VISUALS = ["Realista cinematográfico", "Animación 3D", "Anime", "Ilustración 2D", "Stop motion", "Documental cámara en mano", "Retro VHS/8 mm", "Blanco y negro", "Otro"];

export const STYLE_TONES = ["Íntimo", "Melancólico", "Épico", "Divertido", "Oscuro", "Romántico", "Onírico", "Sacro",
  "Enérgico", "Intenso", "Tenso", "Nostálgico", "Esperanzador", "Sereno", "Misterioso", "Crudo"];

/**
 * Cómo se lee cada tono: la guía va a Claude junto al nombre (guion y prompts) para que siempre se entienda igual,
 * y los sentimientos (claves de SENTIMIENTOS en musica.js) orientan la música del plan de sonido.
 * Crudo no sugiere sentimiento: su música queda libre según la escena.
 */
export const TONE_GUIDES = {
  "Íntimo": ["cercano y personal: planos cerrados, gestos pequeños, luz suave, poco movimiento", ["calma", "romantica"]],
  "Melancólico": ["tristeza serena: ritmo lento, luz apagada, espacios vacíos", ["triste", "nostalgica"]],
  "Épico": ["grandeza: planos amplios, cámara que se eleva, momentos heroicos", ["epica"]],
  "Divertido": ["humor y ligereza: colores vivos, gestos expresivos, ritmo ágil", ["alegre"]],
  "Oscuro": ["amenaza: sombras profundas, contraste alto, colores apagados", ["tension", "misterio"]],
  "Romántico": ["ternura entre personas: luz cálida, miradas, cercanía", ["romantica"]],
  "Onírico": ["como un sueño: luz difusa, movimientos lentos, imágenes que flotan", ["misterio", "calma"]],
  "Sacro": ["solemne y espiritual: simetría, luz que entra desde lo alto, quietud", ["calma", "epica"]],
  "Enérgico": ["cortes más cortos y seguidos, cámara en movimiento, acción física", ["energica"]],
  "Intenso": ["emoción al límite: primeros planos, luz de contraste fuerte", ["epica", "tension"]],
  "Tenso": ["suspenso: encuadres que esconden, pausas, cámara que acecha", ["tension", "suspenso"]],
  "Nostálgico": ["recuerdo: luz cálida y suave, textura de película, ritmo pausado", ["nostalgica"]],
  "Esperanzador": ["va de menos a más y la luz se abre hacia el final", ["alegre", "epica"]],
  "Sereno": ["calma: planos largos, cámara quieta, paleta suave", ["calma"]],
  "Misterioso": ["sombras, niebla, se revela poco", ["misterio", "suspenso"]],
  "Crudo": ["realista: cámara en mano, luz natural, sin adornos", []],
};

/** Guía de los tonos elegidos, en el orden elegido («Tono: guía»). */
export const toneGuides = (tones = []) => tones.filter(tone => TONE_GUIDES[tone]).map(tone => tone + ": " + TONE_GUIDES[tone][0]);

/** Sentimientos de música que acompañan los tonos elegidos, sin repetir. */
export const toneMoods = (tones = []) => [...new Set(tones.flatMap(tone => TONE_GUIDES[tone]?.[1] || []))];

export const STYLE_PALETTES = ["Cálida", "Fría", "Neón nocturna", "Pastel", "Alto contraste", "Natural"];

export const ARTIST_GENRES = ["Pop", "Reguetón", "Rock", "Balada", "Salsa", "Cumbia", "Trap", "Electrónica", "Folk", "Merengue", "Bachata", "Bolero", "Vallenato", "R&B", "Indie/Alternativo", "Otro"];

export const ARTIST_WHO = ["Solo el artista", "Banda", "Bailarines", "Actores con historia"];

export const ARTIST_TYPES = ["Interpretación", "Narrativo", "Conceptual", "Mixto"];

export const emptyStyle = () => ({ visual: "", other: "", tones: [], palette: "", era: "", refs: "", avoid: "" });

export const emptyArtist = () => ({ song: "", singer: "", look: "", wardrobe: "", genre: "", who: [], type: "", singerMode: "", singerRef: "", placeMode: "", place: "" });

export function restoreStyle(raw) {
  const style = emptyStyle();
  if (!raw || typeof raw !== "object") return style;
  style.visual = pickOne(raw.visual, STYLE_VISUALS);
  style.other = shortText(raw.other, 160);
  style.tones = Array.isArray(raw.tones) ? raw.tones.filter(tone => STYLE_TONES.includes(tone)).slice(0, 2) : [];
  style.palette = pickOne(raw.palette, STYLE_PALETTES);
  for (const key of ["era", "refs", "avoid"]) style[key] = shortText(raw[key]);
  return style;
}

export function restoreArtist(raw) {
  const artist = emptyArtist();
  if (!raw || typeof raw !== "object") return artist;
  for (const key of ["song", "singer"]) artist[key] = shortText(raw[key], 120);
  for (const key of ["look", "wardrobe"]) artist[key] = shortText(raw[key], 400);
  artist.genre = pickOne(raw.genre, ARTIST_GENRES);
  artist.who = Array.isArray(raw.who) ? raw.who.filter(item => ARTIST_WHO.includes(item)) : [];
  artist.type = pickOne(raw.type, ARTIST_TYPES);
  artist.singerMode = pickOne(raw.singerMode, ["library", "new"]);
  artist.singerRef = typeof raw.singerRef === "string" && /^P\d{1,2}$/.test(raw.singerRef) ? raw.singerRef : "";
  artist.placeMode = pickOne(raw.placeMode, ["library", "new"]);
  artist.place = shortText(raw.place, 400);
  return artist;
}

export const emptyAudio = () => ({
  plan: null,
  langs: { es: { mode: "record", voiceId: "", voiceName: "" }, en: { mode: "eleven", voiceId: "", voiceName: "" } },
  model: "eleven_v4",
  clips: {},
  // Diálogo en líneas por corte (modo Serie): { "3": [{ id, who, text, how, nota, eleven }] }.
  lines: {},
  // Narración: "none" (sin), "cut" (un trozo por corte) o "continuous" (voz en off en párrafos sobre todo el video).
  narration: "cut",
  voiceover: { es: [], en: [] },
});

export function emptyRefs() { return { items: [], cuts: {}, rev: -1 }; }

export function planKeyOf(plan) {
  const text = plan.revision + "|" + plan.cuts.map(cut => cut.chapter + ":" + cut.shot).join("\n") + "|" + tenths(plan.cuts.at(-1).end);
  let hash = 5381;
  for (let index = 0; index < text.length; index++) hash = (hash * 33 + text.charCodeAt(index)) >>> 0;
  return hash.toString(36);
}

// Puntos válidos: crecientes, dentro del video y sin cortes vacíos.
export function validEdgeUnits(edges, plan) {
  const total = tenths(plan.cuts.at(-1).end);
  return Array.isArray(edges) && edges.length === plan.cuts.length - 1 &&
    edges.every((unit, index) => Number.isInteger(unit) && unit > (index ? edges[index - 1] : 0) && unit < total);
}

// Cortes fijos: la persona los fija y no se mueven ni cambian de largo (ni con la duración de otro corte, ni al mover un
// punto, ni al arreglar los rojos). Se guardan en el proyecto, solo para la misma propuesta. Fijar no espera a «Aplicar».
export function restoreCutPins(raw, plan) {
  if (!plan?.music || !raw || typeof raw !== "object" || raw.key !== planKeyOf(plan) || !Array.isArray(raw.cuts)) return null;
  const cuts = [...new Set(raw.cuts.filter(index => Number.isInteger(index) && index >= 1 && index <= plan.cuts.length))].sort((a, b) => a - b);
  return cuts.length ? { key: raw.key, cuts } : null;
}

export const MIN_VIEWS = 10000000;

export const BPM_TOLERANCE = 8;

export const LEGACY_FORMATS = { "19:6": "16:9", "6:19": "9:16" };

export const normalizeFormat = (value) => LEGACY_FORMATS[value] || value;

export const isoDate = () => new Date().toISOString();

export const emptyMusic = () => ({ song: null, vocal: null, bpm: 0, bpmSource: "", tempo: null, offset: 0, clip: null, analysis: null, recommendations: [], voiceTrim: {}, firstBeat: null, composition: null, feel: null });

export const PROMPT_STATUSES = ["copied", "used"];

export const MAX_HISTORY = 500;

export const isDateText = (value) => typeof value === "string" && value.length <= 40 && !Number.isNaN(Date.parse(value));

export const DRIVE_FILE_ID = /^[A-Za-z0-9_-]{1,200}$/;

export function restorePromptLog(raw) {
  const log = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return log;
  for (const [key, entry] of Object.entries(raw).slice(0, 1000)) {
    if (!/^\d{1,3}:(?:image|animation)$/.test(key) || !entry || typeof entry !== "object") continue;
    const files = Array.isArray(entry.files) ? entry.files.filter(file => file && typeof file.file === "string" && file.file && isDateText(file.at)).slice(-20)
      .map(file => {
        const clean = { file: file.file.slice(0, 200), where: String(file.where || "").slice(0, 300), model: String(file.model || "").slice(0, 60), at: file.at };
        if (typeof file.drive === "string" && DRIVE_FILE_ID.test(file.drive)) clean.drive = file.drive;
        if (validRange(file.range)) clean.range = file.range.slice();
        if (Number.isFinite(file.dur) && file.dur > 0 && file.dur <= 900) clean.dur = Math.round(file.dur * 100) / 100;
        if (Number.isFinite(file.lead) && file.lead >= -30 && file.lead <= 60) clean.lead = Math.round(file.lead * 100) / 100;
        // Copia entera de un video recortado al corte.
        if (typeof file.full === "string" && file.full) clean.full = file.full.slice(0, 200);
        if (clean.full && typeof file.fullDrive === "string" && DRIVE_FILE_ID.test(file.fullDrive)) clean.fullDrive = file.fullDrive;
        if (clean.full && Number.isFinite(file.fullDur) && file.fullDur > 0 && file.fullDur <= 900) clean.fullDur = Math.round(file.fullDur * 100) / 100;
        if (clean.full && Number.isFinite(file.fullLead) && file.fullLead >= -30 && file.fullLead <= 60) clean.fullLead = Math.round(file.fullLead * 100) / 100;
        return clean;
      }) : [];
    if (!PROMPT_STATUSES.includes(entry.status) && !(typeof entry.note === "string" && entry.note.trim()) && !files.length) continue;
    const clean = { status: PROMPT_STATUSES.includes(entry.status) ? entry.status : "", hash: typeof entry.hash === "string" ? entry.hash.slice(0, 16) : "" };
    if (isDateText(entry.copiedAt)) clean.copiedAt = entry.copiedAt;
    if (isDateText(entry.usedAt)) clean.usedAt = entry.usedAt;
    if (typeof entry.note === "string" && entry.note.trim()) clean.note = entry.note.slice(0, 1000);
    if (files.length) clean.files = files;
    log[key] = clean;
  }
  return log;
}

export function restoreHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(item => item && isDateText(item.at) && typeof item.text === "string" && item.text.trim())
    .slice(-MAX_HISTORY).map(item => ({ at: item.at, text: item.text.slice(0, 300) }));
}

// ---------- Gastos de IA ----------
export const MAX_AI_USAGE = 500;

export function restoreAiUsage(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(item => item && isDateText(item.at) && (PROVIDERS[item.provider] || item.provider === "elevenlabs" || item.provider === "wavespeed" || item.provider === "sand") && typeof item.model === "string")
    .slice(-MAX_AI_USAGE).map(item => ({
      at: item.at, provider: item.provider, model: item.model.slice(0, 60), purpose: String(item.purpose || "Consulta de IA").slice(0, 120),
      input: Math.max(0, Math.round(Number(item.input) || 0)), output: Math.max(0, Math.round(Number(item.output) || 0)),
      cost: Number.isFinite(item.cost) && item.cost >= 0 ? item.cost : null, search: item.search === true,
      ...(item.provider === "elevenlabs" ? { unit: item.unit === "segundos" ? "segundos" : "caracteres", credits: Math.max(0, Math.round(Number(item.credits) || 0)) } :
        item.provider === "wavespeed" ? { unit: item.unit === "segundos" ? "segundos" : "imágenes" } : item.provider === "sand" ? { unit: "segundos" } : {}),
    }));
}

export function parseVideoURL(raw) {
  let url;
  try { url = new URL(raw.trim()); } catch { throw new Error("Pega un enlace válido al video de referencia."); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Usa un enlace público que empiece por https://.");
  const host = url.hostname.toLowerCase();
  if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtu.be"].includes(host)) {
    const parts = url.pathname.split("/").filter(Boolean);
    const videoId = host.endsWith("youtu.be") ? parts[0] : (url.searchParams.get("v") ||
      (["shorts", "embed", "live"].includes(parts[0]) ? parts[1] : ""));
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId || "")) throw new Error("Ese enlace de YouTube debe apuntar a un video público.");
    return { fileUri: "https://www.youtube.com/watch?v=" + videoId };
  }
  const suffix = url.pathname.toLowerCase().match(/\.(mp4|webm)$/)?.[1];
  if (!suffix) throw new Error("Usa un video público de YouTube o un enlace directo que termine en .mp4 o .webm. También puedes importar tu análisis.");
  url.hash = "";
  return { fileUri: url.href, mimeType: "video/" + suffix };
}

export function validateReference(data) {
  if (!data) throw new Error("No se encontró un análisis de la referencia.");
  return {
    pattern: required(data.pattern),
    cuts: list(data.cuts, true).map(cut => {
      const start = Number(cut.start);
      const duration = Number(cut.duration);
      if (!Number.isFinite(start) || start < 0 || !Number.isFinite(duration) || duration <= 0) throw new Error("El análisis contiene tiempos no válidos.");
      return {
        start, duration, shot: required(cut.shot), camera: plain(cut.camera), action: required(cut.action),
        cast: plain(cut.cast), wardrobe: plain(cut.wardrobe), location: plain(cut.location), speed: plain(cut.speed),
      };
    }).sort((a, b) => a.start - b.start).slice(0, 220),
  };
}

export function validatePlan(raw, duration, format, revision, music = null) {
  const chapters = list(raw.chapters, true).map(chapter => ({
    title: required(chapter.title), story: required(chapter.story), audio: plain(chapter.audio),
  }));
  const inputCuts = list(raw.cuts, true);
  if (music && chapters.length !== music.sections.length) throw new Error("La propuesta debe incluir una escena por cada sección de la canción.");
  const byChapter = chapters.map(() => []);
  let previousChapter = -1;
  for (const cut of inputCuts) {
    const chapter = cut.chapter;
    if (!Number.isInteger(chapter) || chapter < 0 || chapter >= chapters.length || chapter < previousChapter) {
      throw new Error("La IA desordenó las escenas y sus cortes. Intenta generar la propuesta otra vez.");
    }
    previousChapter = chapter;
    byChapter[chapter].push(cut);
  }
  if (byChapter.some(group => !group.length)) throw new Error("La propuesta tiene escenas sin cortes. Intenta generarla otra vez.");
  const units = music ? byChapter.flatMap((group, index) => {
    const section = music.sections[index];
    return fitDurations(group, section.end - section.start);
  }) : fitDurations(inputCuts, duration);
  let cursor = 0;
  const cuts = inputCuts.map((cut, index) => {
    const chapter = cut.chapter;
    const start = cursor / 10;
    cursor += units[index];
    return {
      index: index + 1, chapter, start, end: cursor / 10, duration: units[index] / 10,
      shot: required(cut.shot), camera: required(cut.camera), action: required(cut.action),
      cast: plain(cut.cast), wardrobe: plain(cut.wardrobe), location: plain(cut.location), speed: plain(cut.speed) || "Normal",
      dialogue: plain(cut.dialogue),
      // Lipsync elegido a mano (paso 03 o línea de cortes): vale aunque el análisis no haya detectado voz ahí.
      lipsync: cut.lipsync === true && (cut.lipsyncByHand === true || (music ? Boolean(music.sections[chapter]?.vocals) : Boolean(plain(cut.dialogue)))),
      ...(cut.lipsync === true && cut.lipsyncByHand === true ? { lipsyncByHand: true } : {}),
    };
  });
  const cast = codedList(list(raw.cast), "P").map(({ code, item }) => ({
    id: code, name: required(item.name), look: plain(item.look), wardrobe: plain(item.wardrobe), measures: plain(item.measures).slice(0, 160),
    // Vestuarios adicionales que propone la IA; se agregan como looks nuevos a la ficha, sin tocar los guardados.
    newLooks: (Array.isArray(item.newLooks) ? item.newLooks : []).map(look => ({ name: plain(look?.name).slice(0, 60), wardrobe: plain(look?.wardrobe).slice(0, 400) }))
      .filter((look, index, all) => look.name && all.findIndex(other => nameKey(other.name) === nameKey(look.name)) === index).slice(0, 4),
  }));
  const locations = codedList(list(raw.locations), "E").map(({ code, item }) => ({ id: code, name: required(item.name), description: plain(item.description), measures: plain(item.measures).slice(0, 160) }));
  // Cada corte apunta a los códigos de sus personajes (P1…) y su escenario (E1…). Si la IA no los dio (propuestas
  // anteriores), se deducen por nombre a partir del texto del corte.
  inputCuts.forEach((input, index) => {
    const cut = cuts[index];
    const given = Array.isArray(input.castIds) ? input.castIds.map(id => plain(id).toUpperCase()) : null;
    cut.castIds = given ? [...new Set(given)].filter(id => cast.some(person => person.id === id)) : namesIn(cut.cast, cast);
    // castLooks va en el mismo orden que castIds: el nombre del look que lleva cada personaje en este corte.
    const looks = {};
    if (given) given.forEach((id, i) => { if (!(id in looks)) looks[id] = plain(Array.isArray(input.castLooks) ? input.castLooks[i] : "").slice(0, 60); });
    cut.castLooks = cut.castIds.map(id => looks[id] || "");
    const place = plain(input.locationId).toUpperCase();
    cut.locationId = locations.some(location => location.id === place) ? place : (input.locationId === undefined ? namesIn(cut.location, locations)[0] || "" : "");
  });
  return {
    title: required(raw.title), summary: required(raw.summary), visual: required(raw.visual), chapters, cuts, cast, locations,
    duration, format, revision: Number.isInteger(revision) ? revision : -1,
    ...(music ? { music } : {}),
  };
}

export function audioDescriptor(value) {
  if (!value || !validMusicDuration(value.duration) || !plain(value.name)) return null;
  const descriptor = { name: plain(value.name), duration: value.duration, size: Number(value.size) || 0, signature: plain(value.signature) };
  if (/^[\w-]{1,200}$/.test(String(value.driveId || ""))) descriptor.driveId = String(value.driveId);
  if (descriptor.driveId && value.library === true) descriptor.library = true;
  return descriptor;
}

export function restoreMusic(raw) {
  const music = emptyMusic();
  if (!raw) return music;
  music.song = audioDescriptor(raw.song);
  music.vocal = audioDescriptor(raw.vocal);
  music.bpm = asBpm(raw.bpm);
  music.bpmSource = music.bpm && ["audio", "manual", "gemini"].includes(raw.bpmSource) ? raw.bpmSource : "";
  if (music.song && raw.tempo && plain(raw.tempo.signature) === songSignature(music.song)) {
    music.tempo = { signature: plain(raw.tempo.signature), bpm: asBpm(raw.tempo.bpm), options: (Array.isArray(raw.tempo.options) ? raw.tempo.options : []).map(asBpm).filter(Boolean).slice(0, 3) };
  }
  music.offset = Math.min(900, Math.max(-900, Number(raw.offset) || 0));
  const clipStart = Number(raw.clip?.start), clipLength = Number(raw.clip?.length);
  if (raw.clip && Number.isFinite(clipStart) && clipStart >= 0 && clipStart < 900 && Number.isFinite(clipLength) && clipLength >= 5 && clipLength <= 180) {
    music.clip = { start: Math.round(clipStart * 10) / 10, length: Math.round(clipLength) };
  }
  // Ajuste a mano del tramo de voz de cada corte (para no cortar una frase): «4@16.00» → segundos antes y después.
  for (const [key, trim] of Object.entries(raw.voiceTrim && typeof raw.voiceTrim === "object" ? raw.voiceTrim : {}).slice(0, 300)) {
    const before = Number(trim?.before), after = Number(trim?.after);
    if (/^\d{1,3}@\d{1,4}\.\d{2}$/.test(key) && Number.isFinite(before) && Number.isFinite(after)) music.voiceTrim[key] = { before: voiceTrimValue(before), after: voiceTrimValue(after) };
  }
  music.analysis = music.song ? normalizeMusicAnalysis(raw.analysis, music.song.duration) : null;
  music.recommendations = Array.isArray(raw.recommendations) ? raw.recommendations.map(safeMusicReference)
    .filter(item => item && Math.abs(tempoDelta(item.bpm, music.bpm)?.delta ?? 999) <= BPM_TOLERANCE).slice(0, 5) : [];
  // Primer beat de la canción (medido o escrito) y la composición adaptada de un videoclip de referencia.
  const at = Number(raw.firstBeat?.at), beatBpm = asBpm(raw.firstBeat?.bpm);
  if (music.song && raw.firstBeat && plain(raw.firstBeat.signature) === songSignature(music.song) && Number.isFinite(at) && at >= 0 && at < 30 && beatBpm) {
    music.firstBeat = { signature: plain(raw.firstBeat.signature), bpm: beatBpm, at: Math.round(at * 1000) / 1000, measured: raw.firstBeat.measured === true };
  }
  music.composition = cleanComposition(raw.composition);
  // Cómo se siente la canción (sensación, interpretación y género): lo oye Gemini o lo eliges tú.
  music.feel = cleanSongFeel(raw.feel, ARTIST_GENRES);
  return music;
}

export const voiceTrimValue = (value) => Math.round(Math.min(VOICE_EDGE.max, Math.max(VOICE_EDGE.min, value)) * 10) / 10;

export const songSignature = (song) => song ? song.signature || song.name + ":" + song.size + ":" + song.duration : "";

export function officialVideoId(value) {
  try {
    const result = parseVideoURL(plain(value)).fileUri;
    const url = new URL(result);
    return url.hostname === "www.youtube.com" ? url.searchParams.get("v") : null;
  } catch { return null; }
}

export function tempoSource(value) {
  try {
    const url = new URL(plain(value));
    const host = url.hostname.replace(/^www\./, "");
    const catalogs = ["songbpm.com", "tunebat.com", "musicstax.com", "getsongbpm.com", "beatport.com", "deezer.com", "bpmfinder.app", "chosic.com"];
    if (url.protocol === "https:" && url.hostname === "www.google.com" && url.pathname === "/search" && plain(url.searchParams.get("q"))) return url.href;
    return url.protocol === "https:" && catalogs.includes(host) && url.pathname.length > 1 ? url.href : "";
  } catch { return ""; }
}

export function safeMusicReference(reference) {
  if (!reference) return null;
  const id = officialVideoId(reference.youtube);
  const source = tempoSource(reference.source);
  const bpm = asBpm(reference.bpm);
  const views = Number(reference.views);
  if (!id || !source || !bpm || !Number.isSafeInteger(views) || views < MIN_VIEWS || !plain(reference.title)) return null;
  const check = asBpm(reference.check);
  const clean = { title: plain(reference.title), source, bpm, views, youtube: "https://www.youtube.com/watch?v=" + id };
  if (check && Math.abs(check - bpm) > 6) clean.check = check;
  // Lo que trae la búsqueda web para decidir: género y tipo de videoclip de las listas de la app, y el porqué (IA).
  const genre = cleanLabel(reference.genre, ARTIST_GENRES);
  const videoType = cleanLabel(reference.videoType, ARTIST_TYPES);
  const reason = plain(reference.reason).slice(0, 240);
  if (genre) clean.genre = genre;
  if (videoType) clean.videoType = videoType;
  if (reason) clean.reason = reason;
  // Sensación rítmica e interpretación: inferidas por la búsqueda web u oídas por Gemini («Escuchar estas 3»).
  const rhythm = cleanFeels(reference.rhythm, RHYTHM_FEELS);
  const voice = cleanFeels(reference.voice, VOCAL_STYLES);
  if (rhythm.length) clean.rhythm = rhythm;
  if (voice.length) clean.voice = voice;
  if (reference.heard === true && (rhythm.length || voice.length)) clean.heard = true;
  const seconds = Math.round(Number(reference.seconds));
  if (seconds > 0 && seconds <= 3600) clean.seconds = seconds;
  return clean;
}



export const AUDIO_CLIP_KEY = /^(?:music|music:\d{1,3}|sfx:\d{1,3}|narr:(?:es|en):\d{1,3}|line:\d{1,3}:l\d{1,2}|vo:(?:es|en):v\d{1,3})$/;

export const VOICE_ID = /^[A-Za-z0-9]{8,40}$/;

export function restoreAudio(raw) {
  const audio = emptyAudio();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return audio;
  for (const lang of Object.keys(AUDIO_LANGS)) {
    const item = raw.langs?.[lang];
    if (!item || typeof item !== "object") continue;
    audio.langs[lang] = {
      mode: Object.hasOwn(AUDIO_MODES, item.mode) ? item.mode : audio.langs[lang].mode,
      voiceId: VOICE_ID.test(item.voiceId || "") ? item.voiceId : "",
      voiceName: String(item.voiceName || "").slice(0, 80),
    };
  }
  if (Object.hasOwn(ELEVEN_MODELS, raw.model)) audio.model = raw.model;
  const plan = raw.plan;
  if (plan && typeof plan === "object" && Array.isArray(plan.cuts) && Number.isInteger(plan.revision)) {
    audio.plan = {
      revision: plan.revision, at: isDateText(plan.at) ? plan.at : "", soundtrack: String(plan.soundtrack || "").slice(0, 4000),
      ...leerMusicaDelPlan(plan),
      cuts: plan.cuts.slice(0, 400).filter(cut => cut && Number.isInteger(cut.index) && cut.index > 0 && cut.index < 1000).map(cut => ({
        index: cut.index, sfx: String(cut.sfx || "").slice(0, 600), loop: cut.loop === true,
        es: String(cut.es || "").slice(0, 1500), en: String(cut.en || "").slice(0, 1500),
        music: musicaDelCorte(cut.music), musicPrompt: String(cut.musicPrompt || "").slice(0, 2000), mood: sentimiento(cut.mood),
      })),
    };
  }
  audio.lines = leerLineas(raw.lines);
  audio.narration = modoNarracion(raw.narration);
  for (const lang of Object.keys(AUDIO_LANGS)) audio.voiceover[lang] = leerParrafos(raw.voiceover?.[lang]);
  if (raw.clips && typeof raw.clips === "object" && !Array.isArray(raw.clips)) {
    for (const [key, clip] of Object.entries(raw.clips).slice(0, 1500)) {
      if (!AUDIO_CLIP_KEY.test(key) || !clip || typeof clip !== "object") continue;
      const clean = {
        source: ["record", "upload"].includes(clip.source) ? clip.source : "eleven",
        hash: String(clip.hash || "").slice(0, 16),
        at: isDateText(clip.at) ? clip.at : "",
        duration: Number.isFinite(clip.duration) && clip.duration > 0 ? Math.round(clip.duration * 100) / 100 : 0,
        mime: /^audio\/[a-z0-9.+-]{1,40}$/.test(clip.mime || "") ? clip.mime : "audio/mpeg",
      };
      if (typeof clip.voice === "string" && clip.voice) clean.voice = clip.voice.slice(0, 80);
      if (typeof clip.driveId === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(clip.driveId)) clean.driveId = clip.driveId;
      audio.clips[key] = clean;
    }
  }
  return audio;
}

// ---------- Fichas de referencia: personajes, escenarios, objetos y estilo ----------
// Cada personaje y escenario de la propuesta tiene una ficha con código fijo (P1, E1…), una descripción que se copia
// igual en cada prompt y sus fotos. Las fotos son entradas de la autora: se guardan en este navegador, en Drive
// (carpeta Referencias del proyecto) y, si hay carpeta local, también ahí. Lo generado sigue sin guardarse en la app.
export const REF_TYPES = {
  character: { prefix: "P", label: "Personaje", plural: "Personajes" },
  location: { prefix: "E", label: "Escenario", plural: "Escenarios" },
  object: { prefix: "O", label: "Objeto", plural: "Objetos" },
  style: { prefix: "S", label: "Estilo", plural: "Referencias de estilo" },
};

export const MAX_REF_ITEMS = 40;

export const MAX_REF_PHOTOS = 24;

export const MAX_LOOKS = 6;

export const REF_CODE = /^[PEOS]\d{1,2}$/;

export const PHOTO_ID = /^[0-9a-f]{12}$/;

export const LOOK_ID = /^[a-f]$/;

export const LIB_ID = /^[0-9a-f]{16}$/;

export function restoreRefs(raw) {
  const refs = emptyRefs();
  if (!raw || typeof raw !== "object") return refs;
  const seen = new Set();
  for (const item of Array.isArray(raw.items) ? raw.items.slice(0, MAX_REF_ITEMS) : []) {
    const type = REF_TYPES[item?.type];
    if (!type || typeof item.id !== "string" || !REF_CODE.test(item.id) || item.id[0] !== type.prefix || seen.has(item.id)) continue;
    seen.add(item.id);
    const looks = item.type === "character" && Array.isArray(item.looks) ? item.looks.filter(look => look && LOOK_ID.test(look.id)).slice(0, MAX_LOOKS)
      .map(look => ({ id: look.id, name: shortText(look.name, 60) || "Look " + look.id.toUpperCase(), wardrobe: shortText(look.wardrobe, 400) })) : [];
    if (item.type === "character" && !looks.length) looks.push({ id: "a", name: "Look A", wardrobe: "" });
    const photos = (Array.isArray(item.photos) ? item.photos : []).filter(photo => photo && PHOTO_ID.test(photo.id) && REF_ROLES[photo.role]?.types.includes(item.type))
      .slice(0, MAX_REF_PHOTOS).map(photo => {
        const clean = {
          id: photo.id, role: photo.role, look: photo.role === "body" && looks.some(look => look.id === photo.look) ? photo.look : "",
          name: shortText(photo.name, 120) || photo.id + ".jpg", mime: /^image\/(?:png|jpeg|webp)$/.test(photo.mime) ? photo.mime : "image/jpeg",
          size: Number.isSafeInteger(photo.size) && photo.size > 0 ? photo.size : 0, at: isDateText(photo.at) ? photo.at : isoDate(),
        };
        if (typeof photo.drive === "string" && DRIVE_FILE_ID.test(photo.drive)) clean.drive = photo.drive;
        if (photo.lib === true && clean.drive) clean.lib = true;
        // Vestuario en maniquí (collage): el prompt del corte pide solo la ropa.
        if (photo.maniqui === true && clean.role === "body") clean.maniqui = true;
        return clean;
      });
    const restored = { id: item.id, type: item.type, name: shortText(item.name, 80) || item.id, description: shortText(item.description, 800), measures: shortText(item.measures, 160), looks, photos };
    // Voz del personaje (modo Serie): la misma en todos sus cortes. id de ElevenLabs o vacío si la graba una persona.
    if (item.type === "character" && item.voice && typeof item.voice === "object") {
      const voice = { id: VOICE_ID.test(item.voice.id || "") ? item.voice.id : "", name: shortText(item.voice.name, 80), how: shortText(item.voice.how, 160) };
      if (voice.id || voice.how) restored.voice = voice;
    }
    if (item.lib && LIB_ID.test(item.lib.id || "") && Number.isInteger(item.lib.version)) restored.lib = { id: item.lib.id, version: item.lib.version };
    refs.items.push(restored);
  }
  if (Number.isInteger(raw.rev)) refs.rev = raw.rev;
  if (raw.cuts && typeof raw.cuts === "object" && !Array.isArray(raw.cuts)) {
    for (const [key, entry] of Object.entries(raw.cuts).slice(0, 400)) {
      if (!/^\d{1,3}$/.test(key) || !entry || typeof entry !== "object") continue;
      const chars = (Array.isArray(entry.chars) ? entry.chars : []).filter(item => item && seen.has(item.id) && item.id[0] === "P").slice(0, 12)
        .map(item => ({ id: item.id, look: LOOK_ID.test(item.look || "") ? item.look : "" }));
      refs.cuts[key] = {
        chars: chars.filter((item, index) => chars.findIndex(other => other.id === item.id) === index),
        location: typeof entry.location === "string" && seen.has(entry.location) && entry.location[0] === "E" ? entry.location : "",
        objects: [...new Set((Array.isArray(entry.objects) ? entry.objects : []).filter(id => seen.has(id) && id[0] === "O"))].slice(0, 12),
      };
    }
  }
  return refs;
}

export const MAX_CUT_VERSIONS = 10;

// Versiones anteriores de los tiempos, guardadas en el proyecto (la original de la propuesta y las últimas).
export function restoreCutTimes(raw, plan) {
  if (!plan?.music || !raw || typeof raw !== "object" || raw.key !== planKeyOf(plan) || !Array.isArray(raw.versions)) return null;
  const versions = raw.versions.slice(0, 40).filter(version => version && isDateText(version.at) && validEdgeUnits(version.edges, plan))
    .map(version => ({ at: version.at, edges: version.edges.slice(), ...(version.original === true ? { original: true } : {}) }));
  const original = versions.find(version => version.original);
  const rest = versions.filter(version => !version.original).slice(-(MAX_CUT_VERSIONS - (original ? 1 : 0)));
  const kept = original ? [original, ...rest] : rest;
  return kept.length ? { key: raw.key, versions: kept } : null;
}

export const validRange = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isInteger) && value[0] >= 0 && value[1] > value[0] && value[1] <= 36000;

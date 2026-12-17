// Análisis de videos de referencia guardados en la Biblioteca (Contraplano › Análisis de video en Drive).
// Reglas puras: el esquema y el prompt que se piden a Gemini (los mismos para hacerlo por fuera), la lectura
// segura de lo que llega o se pega, el ritmo medido por la app, la ficha que se guarda, cómo se busca y qué
// parte se manda al guion. Sin DOM ni Drive: se prueba en tests/unitarias/analisis.test.js.
import { ARTIST_GENRES } from "./proyecto.js";
import { nameKey, plain } from "./texto.js";

export const ANALYSIS_KINDS = { narrative: "Narrativo", music: "Musical" };
export const ANALYSIS_KINDS_PLURAL = { narrative: "Narrativos", music: "Musicales", unclassified: "Sin clasificar" };

export const ANALYSIS_GENRES = {
  narrative: ["Terror", "Suspenso", "Drama", "Comedia", "Romance", "Acción", "Ciencia ficción", "Fantasía", "Documental", "Infantil", "Otro"],
  music: ARTIST_GENRES,
};

export const ANALYSIS_FORMATS = ["16:9", "9:16", "1:1", "4:3", "Otro"];

export const SOUND_KINDS = ["diálogo", "voz en off", "canto", "música", "efecto", "silencio", "texto en pantalla"];

// Cada parte del análisis lleva una marca de precisión fija: de dónde sale el dato.
export const MARKS = {
  visto: "Visto en el video",
  oido: "Oído",
  medido: "Medido por la app",
  inferido: "Inferido por la IA",
  aproximado: "Aproximado",
  sugerido: "Sugerido por la IA",
};

// Lo que se puede tomar de un análisis para un proyecto nuevo (orden de la lista «Qué tomar»).
export const ANALYSIS_PARTS = {
  ritmo: { label: "Ritmo y tipos de plano", mark: "visto" },
  escenas: { label: "Escenas y arco", mark: "inferido" },
  recursos: { label: "Recursos que funcionan", mark: "inferido" },
  paleta: { label: "Paleta y luz", mark: "aproximado" },
  sonido: { label: "Sonido y transcripción", mark: "oido" },
};
export const DEFAULT_PARTS = ["ritmo", "escenas", "recursos"];

export const UNSEEN = "No se distingue";

// Desglose de cámara por corte (todos los análisis) y, en videoclips, la parte de la canción y si se canta.
export const SONG_SECTIONS = ["intro", "verso", "precoro", "coro", "puente", "instrumental", "final"];
export const ANGLES = ["normal", "picado", "contrapicado", "cenital", "nadir"];
export const POSITIONS = ["frontal", "tres cuartos", "lateral", "de espaldas"];
export const HEIGHTS = ["suelo", "cintura", "pecho", "ojos", "alta"];
export const YES_NO = ["sí", "no", UNSEEN.toLowerCase()];
export const TRANSITIONS = ["corte directo", "fundido", "encadenado", "barrido", "match cut", "otra"];
const CAMERA_FIELDS = { angle: ANGLES, position: POSITIONS, height: HEIGHTS, transition: TRANSITIONS };
const MUSIC_FIELDS = { section: SONG_SECTIONS, sings: YES_NO, mouth: YES_NO };
export const MAX_ANALYSIS_CUTS = 220;
const MAX_TEXT = 200000;

// ---------- Esquema que se pide a la IA (Gemini) ----------
const str = { type: "string" };
const num = { type: "number" };
const shape = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const listOf = (items, max, min = 0) => ({ type: "array", items, minItems: min, maxItems: max });

const enumOf = (values) => ({ type: "string", enum: [...values, ""] });
const cutShape = (music) => shape({
  start: num, duration: num, shot: str, camera: str, action: str, cast: str, wardrobe: str, location: str, speed: str,
  ...Object.fromEntries(Object.entries(CAMERA_FIELDS).map(([key, values]) => [key, enumOf(values)])), focus: str,
  ...(music ? Object.fromEntries(Object.entries(MUSIC_FIELDS).map(([key, values]) => [key, enumOf(values)])) : {}),
});

/** El esquema que se pide a Gemini; music: videoclip, con sección de la canción y si se canta en cada corte. */
export const analysisSchema = ({ music = false } = {}) => ({ ...ANALYSIS_SCHEMA, properties: { ...ANALYSIS_SCHEMA.properties, cuts: listOf(cutShape(music), MAX_ANALYSIS_CUTS, 1) } });

export const ANALYSIS_SCHEMA = shape({
  pattern: str,
  suggestion: shape({
    title: str,
    kind: { type: "string", enum: Object.keys(ANALYSIS_KINDS) },
    genre: str,
    format: { type: "string", enum: ANALYSIS_FORMATS },
  }),
  cuts: listOf(shape({ start: num, duration: num, shot: str, camera: str, action: str, cast: str, wardrobe: str, location: str, speed: str }), MAX_ANALYSIS_CUTS, 1),
  scenes: listOf(shape({ start: num, end: num, title: str, location: str }), 40),
  arc: listOf(shape({ start: num, beat: str, note: str }), 12),
  palette: listOf(shape({ start: num, end: num, colors: listOf(str, 6), light: str }), 20),
  sound: listOf(shape({ start: num, end: num, kind: { type: "string", enum: SOUND_KINDS }, who: str, text: str }), 300),
  devices: listOf(shape({ name: str, how: str, start: num }), 10),
});

// Plantilla corta para pegar por fuera: la misma forma, con valores de ejemplo vacíos.
const TEMPLATE = {
  pattern: "", suggestion: { title: "", kind: "narrative", genre: "", format: "16:9" },
  cuts: [{ start: 0, duration: 0, shot: "", camera: "", action: "", cast: "", wardrobe: "", location: "", speed: "normal", angle: "normal", position: "frontal", height: "ojos", focus: "", transition: "corte directo" }],
  scenes: [{ start: 0, end: 0, title: "", location: "" }],
  arc: [{ start: 0, beat: "", note: "" }],
  palette: [{ start: 0, end: 0, colors: ["#000000"], light: "" }],
  sound: [{ start: 0, end: 0, kind: "diálogo", who: "Voz 1", text: "" }],
  devices: [{ name: "", how: "", start: 0 }],
};

/**
 * El prompt del análisis. external: para pegarlo en Gemini por fuera, con la forma exacta de la respuesta.
 * music: videoclip (sección de la canción, si canta y si se le ve la boca). range: { from, to } solo ese tramo.
 */
export function analysisPrompt({ external = false, music = false, range = null } = {}) {
  const lines = [
    range ? "Analiza el montaje de este video solo del segundo " + range.from + " al " + range.to + ". Da los tiempos contados desde el inicio del video completo. Responde en español." :
      "Analiza el montaje de este video desde el inicio hasta el final. Responde en español.",
    "cuts: registra hasta 220 cortes identificables, ordenados por tiempo, con segundo de inicio, duración, tipo de plano, movimiento de cámara, qué se ve, personajes, vestuario, escenario y velocidad aparente (normal, lenta, rápida o indeterminada). Distingue cambios de plano de movimientos dentro del plano.",
    "scenes: agrupa los cortes en escenas con inicio, fin, un título corto y el lugar.",
    "arc: el arco de la historia (presentación, giros, clímax, cierre) con su segundo de inicio y para qué sirve ese tramo. En un videoclip, cómo cambia la energía. Esto es interpretación: escríbelo como tal.",
    "palette: de 3 a 6 colores aproximados en hexadecimal por tramo y el tipo de luz (por ejemplo noche azul, tungsteno, contraluz).",
    "sound: transcribe lo que se dice con inicio, fin y quién habla (Voz 1, Voz 2… si no se sabe el nombre); marca también música, efectos, silencios y texto en pantalla.",
    "devices: hasta 10 recursos de montaje o puesta en escena que se puedan reutilizar (por ejemplo «plano fijo largo antes del susto»), con cómo se hacen y dónde aparecen.",
    "pattern: resume la cadencia, el contraste entre planos, la cámara, los cambios de lugar y cuánto dura el video. Indica si agrupaste cortes demasiado rápidos para distinguir.",
    "suggestion: un título descriptivo corto, si es narrativo (narrative) o un videoclip musical (music), el género (" + ANALYSIS_GENRES.narrative.slice(0, -1).join(", ") + " o, en videoclips, " + ANALYSIS_GENRES.music.slice(0, -1).join(", ") + ") y la relación de aspecto.",
    "En cada corte agrega la cámara: angle (" + ANGLES.join(", ") + "), position respecto a quien se enfoca (" + POSITIONS.join(", ") + "), height de la cámara (" + HEIGHTS.join(", ") + "), focus (a quién o a qué enfoca) y transition hacia el corte siguiente (" + TRANSITIONS.join(", ") + "). Deja vacío lo que no se distinga.",
    music ? "Es un videoclip. En cada corte agrega también section, la parte de la canción que suena (" + SONG_SECTIONS.join(", ") + "); sings, si la persona que canta está cantando en ese corte (sí, no o " + UNSEEN.toLowerCase() + "); y mouth, si se le ve la boca (sí, no o " + UNSEEN.toLowerCase() + "). Fíjate en el movimiento de los labios, no en si suena la voz." : "",
    "Usa tiempos aproximados sustentados por los fotogramas. No inventes: cuando un detalle no se vea o no se oiga con claridad escribe «" + UNSEEN + "» y deja vacías las listas que no apliquen.",
  ];
  if (external) {
    const template = music ? { ...TEMPLATE, cuts: [{ ...TEMPLATE.cuts[0], section: "coro", sings: "sí", mouth: "sí" }] } : TEMPLATE;
    lines.push("Responde solo con un objeto JSON con esta forma exacta (las mismas claves en inglés), sin texto antes ni después:", JSON.stringify(template));
  }
  return lines.filter(Boolean).join("\n\n");
}

// ---------- Lectura segura ----------
const finite = (value) => Number.isFinite(Number(value)) ? Number(value) : NaN;
const round1 = (value) => Math.round(value * 10) / 10;
const text = (value, max = 600) => plain(value).slice(0, max);
const arr = (value, max) => Array.isArray(value) ? value.slice(0, max) : [];
const HEX = /^#[0-9a-f]{6}$/i;
const time = (value) => { const n = finite(value); return Number.isFinite(n) && n >= 0 ? round1(n) : NaN; };

function cleanCut(cut) {
  if (!cut || typeof cut !== "object") return null;
  const start = time(cut.start);
  const duration = finite(cut.duration);
  if (!Number.isFinite(start) || !Number.isFinite(duration) || duration <= 0) return null;
  return {
    start, duration: round1(Math.max(0.1, duration)), shot: text(cut.shot, 200) || UNSEEN, camera: text(cut.camera, 200), action: text(cut.action) || UNSEEN,
    cast: text(cut.cast, 300), wardrobe: text(cut.wardrobe, 300), location: text(cut.location, 300), speed: text(cut.speed, 40),
    ...pickedFields(cut),
  };
}

// Campos de lista (ángulo, posición, sección, canta…): solo valores de la lista; «a quién enfoca», texto corto.
function pickedFields(cut) {
  const out = {};
  for (const [key, values] of Object.entries({ ...CAMERA_FIELDS, ...MUSIC_FIELDS })) {
    const value = plain(cut[key]).toLowerCase().replace(/^si$/, "sí");
    const found = values.find(option => nameKey(option) === nameKey(value));
    if (found) out[key] = found;
  }
  const focus = text(cut.focus, 120);
  if (focus) out.focus = focus;
  return out;
}

function cleanSpan(item, extra) {
  if (!item || typeof item !== "object") return null;
  const start = time(item.start);
  if (!Number.isFinite(start)) return null;
  const end = time(item.end);
  return { start, end: Number.isFinite(end) && end >= start ? end : start, ...extra(item) };
}

/**
 * Análisis completo (de la app o pegado), sin confiar en él. Acepta también el formato antiguo (solo pattern y cuts).
 * Lanza un error si no trae ningún corte con tiempos válidos.
 */
export function validateAnalysis(raw) {
  if (!raw || typeof raw !== "object") throw new Error("No se encontró un análisis de la referencia.");
  const cuts = arr(raw.cuts, 1000).map(cleanCut).filter(Boolean).sort((a, b) => a.start - b.start).slice(0, MAX_ANALYSIS_CUTS);
  if (!cuts.length) throw new Error("El análisis no trae cortes con tiempos válidos.");
  const suggestion = raw.suggestion && typeof raw.suggestion === "object" ? raw.suggestion : {};
  const kind = suggestion.kind in ANALYSIS_KINDS ? suggestion.kind : "";
  return {
    pattern: text(raw.pattern, 4000) || UNSEEN,
    suggestion: {
      title: text(suggestion.title, 120), kind, genre: matchGenre(suggestion.genre, kind),
      format: ANALYSIS_FORMATS.includes(suggestion.format) ? suggestion.format : "",
    },
    cuts,
    scenes: arr(raw.scenes, 40).map(item => cleanSpan(item, s => ({ title: text(s.title, 160), location: text(s.location, 300) }))).filter(Boolean),
    arc: arr(raw.arc, 12).map(item => cleanSpan({ ...item, end: item?.start }, a => ({ beat: text(a.beat, 160), note: text(a.note, 400) }))).filter(item => item && (item.beat || item.note))
      .map(({ end: _end, ...rest }) => rest),
    palette: arr(raw.palette, 20).map(item => cleanSpan(item, p => ({ colors: arr(p.colors, 6).map(plain).filter(color => HEX.test(color)).map(color => color.toLowerCase()), light: text(p.light, 200) })))
      .filter(item => item && (item.colors.length || item.light)),
    sound: arr(raw.sound, 300).map(item => cleanSpan(item, s => ({ kind: SOUND_KINDS.includes(s.kind) ? s.kind : "música", who: text(s.who, 60), text: text(s.text, 600) }))).filter(Boolean),
    devices: arr(raw.devices, 10).map(item => item && typeof item === "object" ? { name: text(item.name, 160), how: text(item.how, 400), start: Number.isFinite(time(item.start)) ? time(item.start) : null } : null)
      .filter(item => item && item.name),
    ...appFields(raw),
  };
}

// Datos que pone la app, no la IA: el BPM de la canción del video (para contar beats) y el tramo analizado.
function appFields(raw) {
  const out = {};
  const bpm = Number(raw.songBpm);
  if (bpm >= 30 && bpm <= 300) out.songBpm = Math.round(bpm * 10) / 10;
  const from = time(raw.range?.from), to = time(raw.range?.to);
  if (Number.isFinite(from) && Number.isFinite(to) && to > from) out.range = { from, to };
  return out;
}

/**
 * Tramo analizado: Gemini a veces cuenta desde el inicio del tramo en vez del video completo.
 * Si todos los cortes caen antes del inicio del tramo y caben en él, se corren al tiempo del video.
 */
export function placeInRange(data, range) {
  if (!data || !range) return data;
  const length = range.to - range.from;
  const end = Math.max(...data.cuts.map(cut => cut.start + cut.duration));
  const relative = range.from > 1 && data.cuts.every(cut => cut.start < range.from - 0.5) && end <= length + 1.5;
  const shift = (value) => round1(value + range.from);
  const moved = !relative ? data : {
    ...data,
    cuts: data.cuts.map(cut => ({ ...cut, start: shift(cut.start) })),
    scenes: data.scenes.map(item => ({ ...item, start: shift(item.start), end: shift(item.end) })),
    arc: data.arc.map(item => ({ ...item, start: shift(item.start) })),
    palette: data.palette.map(item => ({ ...item, start: shift(item.start), end: shift(item.end) })),
    sound: data.sound.map(item => ({ ...item, start: shift(item.start), end: shift(item.end) })),
    devices: data.devices.map(item => ({ ...item, start: item.start == null ? null : shift(item.start) })),
  };
  return { ...moved, range: { from: range.from, to: range.to } };
}

/** Beats que dura un corte con ese BPM, al medio beat (lo calcula la app; no lo dice la IA). */
export function beatsOf(duration, bpm) {
  if (!(bpm > 0) || !(duration > 0)) return 0;
  return Math.max(0.5, Math.round(duration * bpm / 60 * 2) / 2);
}

/**
 * Estilo de dirección contado por la app sobre los cortes que vio Gemini: cuántos de cada plano, movimiento,
 * ángulo y posición, en cuántos canta, y el ritmo (también en beats si se sabe el BPM).
 */
export function styleOf(cuts, bpm = 0) {
  const rhythm = rhythmOf(cuts);
  if (!rhythm) return null;
  const tally = (values) => {
    const counts = new Map();
    for (const value of values) {
      const label = plain(value);
      if (!label || nameKey(label) === nameKey(UNSEEN)) continue;
      const key = nameKey(label);
      const item = counts.get(key) || { label, count: 0 };
      item.count++;
      counts.set(key, item);
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 6);
  };
  const beats = bpm > 0 ? cuts.map(cut => beatsOf(cut.duration, bpm)).sort((a, b) => a - b) : [];
  const middle = Math.floor(beats.length / 2);
  return {
    total: cuts.length, rhythm,
    shots: tally(cuts.map(cut => cut.shot)),
    cameras: tally(cuts.map(cut => cut.camera)),
    angles: tally(cuts.map(cut => cut.angle)),
    positions: tally(cuts.map(cut => cut.position)),
    sings: cuts.some(cut => cut.sings) ? { yes: cuts.filter(cut => cut.sings === "sí").length, no: cuts.filter(cut => cut.sings === "no").length } : null,
    beats: beats.length ? { mean: round1(beats.reduce((sum, value) => sum + value, 0) / beats.length), median: beats.length % 2 ? beats[middle] : (beats[middle - 1] + beats[middle]) / 2 } : null,
  };
}

/** El género de la lista que corresponde a ese texto (sin tildes ni mayúsculas), o vacío. */
export function matchGenre(value, kind = "") {
  const key = nameKey(value);
  if (!key) return "";
  const lists = kind ? [ANALYSIS_GENRES[kind]] : [ANALYSIS_GENRES.narrative, ANALYSIS_GENRES.music];
  for (const genres of lists) {
    const found = genres.find(genre => nameKey(genre) === key);
    if (found) return found;
  }
  return "";
}

/**
 * Lo que se pegó por fuera: el JSON del análisis (aunque venga entre ``` o con texto alrededor) o null si no lo es.
 * Si no es JSON, la app lo guarda igual como texto (tabla o descripción), como hoy.
 */
export function parsePastedAnalysis(pasted) {
  const raw = String(pasted || "");
  const first = raw.indexOf("{");
  const last = raw.lastIndexOf("}");
  if (first < 0 || last <= first) return null;
  try {
    return validateAnalysis(JSON.parse(raw.slice(first, last + 1)));
  } catch {
    return null;
  }
}

// ---------- Ritmo medido por la app (no lo dice la IA: sale de los tiempos) ----------
export function rhythmOf(cuts, bars = 14) {
  const valid = (cuts || []).filter(cut => Number.isFinite(cut.start) && cut.duration > 0);
  if (!valid.length) return null;
  const durations = valid.map(cut => cut.duration).sort((a, b) => a - b);
  const begin = Math.min(...valid.map(cut => cut.start));
  const end = Math.max(...valid.map(cut => cut.start + cut.duration));
  const total = Math.max(0.1, end - begin);
  const middle = Math.floor(durations.length / 2);
  const counts = Array.from({ length: bars }, () => 0);
  for (const cut of valid) counts[Math.min(bars - 1, Math.floor((cut.start - begin) / total * bars))]++;
  const peak = Math.max(...counts) || 1;
  return {
    count: valid.length,
    seconds: round1(total),
    perMinute: round1(valid.length / (total / 60)),
    mean: round1(durations.reduce((sum, value) => sum + value, 0) / durations.length),
    median: round1(durations.length % 2 ? durations[middle] : (durations[middle - 1] + durations[middle]) / 2),
    shortest: durations[0],
    longest: durations.at(-1),
    bars: counts.map(count => Math.round(count / peak * 100) / 100),
  };
}

// ---------- La fuente: para avisar «ya analizaste este video» ----------
/** Una clave estable para el mismo video: el id de YouTube o de Drive, o el enlace sin #. */
export function sourceKey(url) {
  const raw = plain(url);
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
    if (host === "youtube.com" || host === "youtu.be") {
      const parts = parsed.pathname.split("/").filter(Boolean);
      const id = host === "youtu.be" ? parts[0] : parsed.searchParams.get("v") || (["shorts", "embed", "live"].includes(parts[0]) ? parts[1] : "");
      if (/^[A-Za-z0-9_-]{11}$/.test(id || "")) return "yt:" + id;
    }
    if (host.endsWith("drive.google.com")) {
      const id = parsed.pathname.match(/\/d\/([A-Za-z0-9_-]{10,})/)?.[1] || parsed.searchParams.get("id");
      if (id) return "drive:" + id;
    }
    parsed.hash = "";
    return parsed.href.slice(0, 500);
  } catch {
    return raw.toLowerCase().slice(0, 200);
  }
}

// ---------- La ficha guardada ----------
const ORIGINS = ["app", "fuera", "tabla", "proyecto"];
const isoish = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) ? value.slice(0, 40) : "";

/**
 * Ficha nueva para la biblioteca. Si la IA sugirió tipo y género se usan (se pueden cambiar después);
 * si no, el tipo del proyecto y sin género.
 */
export function newRecord({ id, data = null, text: pastedText = "", url = "", origin = "app", model = "", projectKind = "", now, used = null }) {
  const suggestion = data?.suggestion || {};
  const rhythm = data ? rhythmOf(data.cuts) : null;
  const kind = suggestion.kind || (projectKind in ANALYSIS_KINDS ? projectKind : "");
  return cleanRecord({
    id, v: 1, title: suggestion.title || "", kind, genre: matchGenre(suggestion.genre, kind), tags: [], format: suggestion.format || "",
    duration: rhythm ? rhythm.seconds : 0, source: { url: plain(url), key: sourceKey(url) }, origin, model, createdAt: now, updatedAt: now,
    notes: "", usedIn: used ? [used] : [], data, text: data ? "" : pastedText,
    suggested: { kind: suggestion.kind || "", genre: matchGenre(suggestion.genre, suggestion.kind || "") },
  });
}

/** Una ficha leída de Drive, sin confiar en ella. Devuelve null si no sirve. */
export function cleanRecord(raw) {
  if (!raw || typeof raw !== "object" || !/^[0-9a-f]{16}$/.test(String(raw.id || ""))) return null;
  let data = null;
  if (raw.data) {
    try { data = validateAnalysis(raw.data); } catch { data = null; }
  }
  const pasted = typeof raw.text === "string" ? raw.text.slice(0, MAX_TEXT) : "";
  if (!data && !pasted.trim()) return null;
  const kind = raw.kind in ANALYSIS_KINDS ? raw.kind : "";
  const suggested = raw.suggested && typeof raw.suggested === "object" ? raw.suggested : {};
  return {
    id: raw.id, v: 1,
    title: text(raw.title, 120),
    kind,
    genre: matchGenre(raw.genre, kind),
    tags: arr(raw.tags, 12).map(tag => text(tag, 40)).filter(Boolean),
    format: ANALYSIS_FORMATS.includes(raw.format) ? raw.format : "",
    duration: Number.isFinite(Number(raw.duration)) && Number(raw.duration) > 0 ? round1(Number(raw.duration)) : 0,
    source: { url: text(raw.source?.url, 2000), key: sourceKey(raw.source?.url) || text(raw.source?.key, 500) },
    origin: ORIGINS.includes(raw.origin) ? raw.origin : "app",
    model: text(raw.model, 80),
    createdAt: isoish(raw.createdAt),
    updatedAt: isoish(raw.updatedAt) || isoish(raw.createdAt),
    notes: text(raw.notes, 4000),
    usedIn: arr(raw.usedIn, 50).filter(item => item && /^[0-9a-f]{16}$/.test(String(item.id || ""))).map(item => ({ id: item.id, title: text(item.title, 100), at: isoish(item.at) })),
    data,
    text: data ? "" : pasted,
    suggested: { kind: suggested.kind in ANALYSIS_KINDS ? suggested.kind : "", genre: matchGenre(suggested.genre, suggested.kind || "") },
  };
}

/** Título para mostrar: el suyo, el sugerido o uno con la fecha. */
export function recordTitle(record) {
  return record.title || record.data?.suggestion?.title || "Análisis del " + (record.createdAt ? record.createdAt.slice(8, 10) + "-" + record.createdAt.slice(5, 7) : "video");
}

/** Anota que la ficha se usó en un proyecto (sin repetir). Devuelve si cambió. */
export function markUsed(record, project, now) {
  if (!project?.id || record.usedIn.some(item => item.id === project.id)) return false;
  record.usedIn = [...record.usedIn, { id: project.id, title: text(project.title, 100), at: now }].slice(-50);
  return true;
}

// ---------- Buscar y sugerir ----------
/** Filtra por tipo («unclassified» = sin tipo o sin género), género, formato y palabras. */
export function filterRecords(records, { kind = "", genre = "", format = "", words = "" } = {}) {
  const terms = nameKey(words).split(" ").filter(Boolean);
  return records.filter(record => {
    if (kind === "unclassified" ? record.kind && record.genre : kind && record.kind !== kind) return false;
    if (genre && record.genre !== genre) return false;
    if (format && record.format !== format) return false;
    if (!terms.length) return true;
    const haystack = nameKey([recordTitle(record), record.genre, record.tags.join(" "), record.notes, record.data?.pattern || "", (record.data?.devices || []).map(item => item.name).join(" ")].join(" "));
    return terms.every(term => haystack.includes(term));
  }).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

/** Género que se deduce del proyecto: el del artista (videoclip) o una palabra de la lista en el relato. */
export function genreHint({ kind, story = "", artistGenre = "" }) {
  if (kind === "music") return ANALYSIS_GENRES.music.includes(artistGenre) && artistGenre !== "Otro" ? artistGenre : "";
  const words = " " + nameKey(story) + " ";
  return ANALYSIS_GENRES.narrative.find(genre => genre !== "Otro" && words.includes(" " + nameKey(genre) + " ")) || "";
}

/** Los análisis que convienen a este proyecto: mismo tipo, primero los del mismo género. Solo sugiere. */
export function suggestRecords(records, { kind, genre = "" }, limit = 3) {
  return records
    .filter(record => !record.kind || record.kind === kind)
    .map(record => ({ record, score: (record.kind === kind ? 2 : 0) + (genre && record.genre === genre ? 4 : 0) }))
    .sort((a, b) => b.score - a.score || (b.record.updatedAt || "").localeCompare(a.record.updatedAt || ""))
    .slice(0, limit)
    .map(item => item.record);
}

// ---------- Lo que va al guion ----------
const inRange = (from, to) => (item) => {
  const start = item.start ?? 0;
  const end = item.end ?? (item.duration != null ? start + item.duration : start);
  return end > from && start < to || (start >= from && start <= to && end === start);
};

/** Recorta un análisis a un tramo [from, to] y pone los tiempos desde cero. */
export function clipAnalysisRange(data, from, to) {
  if (!data) return data;
  const start = Number.isFinite(from) && from > 0 ? from : 0;
  const end = Number.isFinite(to) && to > start ? to : Infinity;
  if (start === 0 && end === Infinity) return data;
  const shift = (value) => round1(Math.max(0, value - start));
  const cut = (item) => {
    const s = Math.max(item.start, start);
    const e = Math.min(item.start + item.duration, end);
    return { ...item, start: shift(s), duration: round1(Math.max(0.1, e - s)) };
  };
  const span = (item) => ({ ...item, start: shift(Math.max(item.start, start)), end: shift(Math.min(item.end ?? item.start, end)) });
  return {
    ...data,
    cuts: data.cuts.filter(inRange(start, end)).map(cut),
    scenes: data.scenes.filter(inRange(start, end)).map(span),
    arc: data.arc.filter(item => item.start >= start && item.start < end).map(item => ({ ...item, start: shift(item.start) })),
    palette: data.palette.filter(inRange(start, end)).map(span),
    sound: data.sound.filter(inRange(start, end)).map(span),
    devices: data.devices.filter(item => item.start == null || (item.start >= start && item.start < end)).map(item => ({ ...item, start: item.start == null ? null : shift(item.start) })),
  };
}

/** Las partes que ese análisis tiene de verdad (las vacías no se ofrecen). */
export function availableParts(data) {
  if (!data) return [];
  return Object.keys(ANALYSIS_PARTS).filter(part => ({
    ritmo: data.cuts.length, escenas: data.scenes.length || data.arc.length, recursos: data.devices.length, paleta: data.palette.length, sonido: data.sound.length,
  })[part]);
}

function partsPayload(data, parts) {
  const out = {};
  const has = new Set(parts);
  if (has.has("ritmo")) {
    const rhythm = rhythmOf(data.cuts);
    out.guiaDeMontaje = data.pattern;
    out.ritmoMedido = rhythm && { cortes: rhythm.count, segundos: rhythm.seconds, cortesPorMinuto: rhythm.perMinute, duracionMedia: rhythm.mean, duracionMediana: rhythm.median, masCorto: rhythm.shortest, masLargo: rhythm.longest };
    out.cuts = data.cuts;
  }
  if (has.has("escenas")) {
    if (data.scenes.length) out.escenasVistas = data.scenes;
    if (data.arc.length) out.arcoInferido = data.arc;
  }
  if (has.has("recursos") && data.devices.length) out.recursosInferidos = data.devices;
  if (has.has("paleta") && data.palette.length) out.paletaAproximada = data.palette;
  if (has.has("sonido") && data.sound.length) out.sonidoOido = data.sound;
  return out;
}

/**
 * Lo que se manda como analisisDeReferencia al proponer el guion: solo las partes elegidas, del tramo elegido,
 * con lo inferido nombrado como inferido. Un análisis antiguo sin «use» manda lo de siempre (guía y cortes).
 * reference: { kind, text?, data?, use?: { parts, from, to }, extra?: { title, parts, data } }
 */
export function referencePayload(reference) {
  if (!reference) return undefined;
  if (reference.kind === "imported") {
    if (!reference.extra?.data) return reference.text;
    return { tablaDeCortes: reference.text, ...extraPayload(reference.extra) };
  }
  const data = reference.data;
  if (!data) return undefined;
  const use = reference.use || {};
  const offered = availableParts(data);
  const parts = (Array.isArray(use.parts) ? use.parts : DEFAULT_PARTS).filter(part => offered.includes(part));
  const clipped = clipAnalysisRange(data, use.from, use.to);
  const payload = partsPayload(clipped, parts.length ? parts : ["ritmo"]);
  const inferred = Object.keys(payload).some(key => /Inferid/.test(key));
  if (inferred || reference.extra) payload.nota = "Es una guía de otro video, no una copia. Lo «visto» y «oído» sale del video; lo «inferido» es interpretación de la IA y lo «aproximado» no es exacto. Manda el relato, las fichas y la duración del proyecto.";
  return { ...payload, ...extraPayload(reference.extra) };
}

function extraPayload(extra) {
  if (!extra?.data) return {};
  const parts = (extra.parts || []).filter(part => availableParts(extra.data).includes(part));
  if (!parts.length) return {};
  return { otroAnalisis: { titulo: extra.title || "", ...partsPayload(extra.data, parts) } };
}

// ---------- Versión legible (.md) ----------
const clock = (seconds) => {
  const total = Math.max(0, Math.round(seconds || 0));
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
};
const cell = (value) => String(value ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();

/** El análisis como Markdown: para leerlo sin la app, copiarlo o pegarlo en otra IA. */
export function recordMarkdown(record) {
  const lines = ["# " + recordTitle(record), ""];
  const facts = [record.kind ? ANALYSIS_KINDS[record.kind] : "Sin tipo", record.genre || "Sin género", record.format, record.duration ? clock(record.duration) : ""].filter(Boolean);
  lines.push(facts.join(" · "));
  if (record.source.url) lines.push("", "Fuente: " + record.source.url);
  lines.push("", "Hecho " + ({ app: "en Contraplano", fuera: "por fuera y pegado", tabla: "a mano (tabla pegada)", proyecto: "en un proyecto" })[record.origin] + (record.model ? " con " + record.model : "") + (record.createdAt ? " · " + record.createdAt.slice(0, 10) : ""));
  if (record.tags.length) lines.push("Etiquetas: " + record.tags.join(", "));
  if (record.notes) lines.push("", "## Notas", "", record.notes);
  const data = record.data;
  if (!data) {
    lines.push("", "## Análisis pegado", "", record.text);
    return lines.join("\n") + "\n";
  }
  const rhythm = rhythmOf(data.cuts);
  lines.push("", "## Ritmo (" + MARKS.medido.toLowerCase() + ")", "", rhythm.count + " cortes · " + rhythm.perMinute + " por minuto · media " + rhythm.mean + " s · mediana " + rhythm.median + " s · de " + rhythm.shortest + " s a " + rhythm.longest + " s");
  lines.push("", "## Guía de montaje", "", data.pattern);
  if (data.arc.length) {
    lines.push("", "## Arco de la historia (" + MARKS.inferido.toLowerCase() + ")", "");
    for (const item of data.arc) lines.push("- " + clock(item.start) + " · " + [item.beat, item.note].filter(Boolean).join(": "));
  }
  if (data.scenes.length) {
    lines.push("", "## Escenas (" + MARKS.visto.toLowerCase() + ")", "");
    for (const item of data.scenes) lines.push("- " + clock(item.start) + "–" + clock(item.end) + " · " + [item.title, item.location].filter(Boolean).join(" · "));
  }
  if (data.devices.length) {
    lines.push("", "## Recursos que funcionan (" + MARKS.inferido.toLowerCase() + ")", "");
    for (const item of data.devices) lines.push("- " + item.name + (item.how ? ": " + item.how : "") + (item.start != null ? " (" + clock(item.start) + ")" : ""));
  }
  if (data.palette.length) {
    lines.push("", "## Paleta y luz (" + MARKS.aproximado.toLowerCase() + ")", "");
    for (const item of data.palette) lines.push("- " + clock(item.start) + "–" + clock(item.end) + " · " + [item.colors.join(" "), item.light].filter(Boolean).join(" · "));
  }
  if (data.sound.length) {
    lines.push("", "## Sonido y texto (" + MARKS.oido.toLowerCase() + ")", "");
    for (const item of data.sound) lines.push("- " + clock(item.start) + "–" + clock(item.end) + " · " + item.kind + (item.who ? " · " + item.who : "") + (item.text ? ": " + item.text : ""));
  }
  // Columnas: las de siempre y, si el análisis las trae, beats, sección, ángulo, enfoque, si canta y transición.
  const bpm = data.songBpm || 0;
  const has = (key) => data.cuts.some(item => item[key]);
  const columns = [
    ["Inicio", item => clock(item.start)], ["Duración", item => item.duration + " s"],
    bpm && ["Beats", item => beatsOf(item.duration, bpm)], has("section") && ["Sección", item => item.section],
    ["Plano", item => item.shot], ["Cámara", item => item.camera],
    (has("angle") || has("position") || has("height")) && ["Ángulo · posición · altura", item => [item.angle, item.position, item.height].filter(Boolean).join(" · ")],
    has("focus") && ["Enfoca", item => item.focus], has("sings") && ["Canta", item => [item.sings, item.mouth && "boca: " + item.mouth].filter(Boolean).join(" · ")],
    ["Acción", item => item.action], ["Personajes", item => item.cast], ["Vestuario", item => item.wardrobe], ["Escenario", item => item.location], ["Velocidad", item => item.speed],
    has("transition") && ["Transición", item => item.transition],
  ].filter(Boolean);
  lines.push("", "## Cortes (" + MARKS.visto.toLowerCase() + ")", "", "| " + columns.map(([name]) => name).join(" | ") + " |", "|" + columns.map(() => "---|").join(""));
  for (const item of data.cuts) lines.push("| " + columns.map(([, value]) => cell(value(item))).join(" | ") + " |");
  if (bpm) lines.push("", "Beats calculados por la app con " + bpm + " BPM (duración × BPM ÷ 60, al medio beat).");
  return lines.join("\n") + "\n";
}

/** Nombre del archivo en Drive: título y fecha, sin caracteres que estorben. */
export function recordFileName(record, extension = "json") {
  const base = recordTitle(record).replace(/[\\/:*?"<>|\n\r\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Análisis";
  return base + " · " + (record.createdAt || "").slice(0, 10) + "." + extension;
}

// ---------- Lo guardado en el proyecto ----------
const cleanUse = (use) => {
  if (!use || typeof use !== "object") return undefined;
  const from = time(use.from);
  const to = time(use.to);
  return {
    parts: arr(use.parts, 8).filter(part => part in ANALYSIS_PARTS),
    from: Number.isFinite(from) ? from : null,
    to: Number.isFinite(to) && (!Number.isFinite(from) || to > from) ? to : null,
  };
};
const cleanLib = (lib) => lib && /^[0-9a-f]{16}$/.test(String(lib.id || "")) ? { id: lib.id, title: text(lib.title, 120) } : undefined;

/**
 * Lo que la referencia de un proyecto guarda además de lo de siempre: el análisis completo (escenas, arco…),
 * de qué ficha de la biblioteca viene, qué partes y qué tramo se toman y otro análisis sumado. Sin confiar en nada.
 */
export function restoreReferenceExtras(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  if (raw.kind === "analysis" && raw.data) {
    try { out.data = validateAnalysis(raw.data); } catch { /* Se queda la lectura de siempre. */ }
  }
  const lib = cleanLib(raw.lib);
  if (lib) out.lib = lib;
  const use = cleanUse(raw.use);
  if (use) out.use = use;
  if (raw.extra && typeof raw.extra === "object") {
    try {
      out.extra = { lib: cleanLib(raw.extra.lib), title: text(raw.extra.title, 120), parts: arr(raw.extra.parts, 8).filter(part => part in ANALYSIS_PARTS), data: validateAnalysis(raw.extra.data) };
    } catch { /* Sin el otro análisis. */ }
  }
  return out;
}

// Videoclips de referencia por ritmo: lo que se guarda de cada uno, cuánto se aleja su tempo del de tu canción
// y en qué coincide con tu proyecto. Solo datos que la app puede comprobar: nada de porcentajes de parecido.
// Reglas puras, sin DOM: se prueban en tests/unitarias/referencias.test.js.
import { plain } from "./texto.js";

/** Cuántas tarjetas se ven sin desplegar; el resto queda plegado. */
export const VISIBLE_REFERENCES = 3;

/**
 * El tempo de la referencia contado al pulso de tu canción: tal cual, a la mitad o al doble, el más cercano.
 * Devuelve { counted, delta } con delta = counted − bpm (negativo: más lenta), redondeado a décimas.
 */
export function tempoDelta(refBpm, bpm) {
  const ref = Number(refBpm), own = Number(bpm);
  if (!(ref > 0) || !(own > 0)) return null;
  const counted = [ref, ref / 2, ref * 2].reduce((best, value) => Math.abs(value - own) < Math.abs(best - own) ? value : best);
  return { counted: Math.round(counted * 10) / 10, delta: Math.round((counted - own) * 10) / 10 };
}

/** «+1.3 BPM», «−0.4 BPM» o «mismo BPM» (números como el resto de la app). */
export function deltaLabel(delta) {
  if (!delta) return "mismo BPM";
  const value = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(Math.abs(delta));
  return (delta > 0 ? "+" : "−") + value + " BPM";
}

/** Género y tipo de videoclip de la referencia, solo si están en las listas de la app. */
export function cleanLabel(value, options) {
  const text = plain(value).toLowerCase();
  return options.find(option => option.toLowerCase() === text) || "";
}

/** Cómo se siente el ritmo de una canción (listas cerradas: la IA no puede inventar palabras). */
export const RHYTHM_FEELS = ["Bailable", "Enérgica", "Constante", "Pausada", "Lenta"];
/** Cómo se canta: la actitud de la interpretación. */
export const VOCAL_STYLES = ["Desafiante", "Empoderada", "Alegre", "Dramática", "Íntima", "Melancólica", "Romántica", "Sensual"];
/** Hasta cuántas de cada lista (como el Tono). */
export const MAX_FEELS = 2;

/** Valores de una lista cerrada, sin repetir y hasta MAX_FEELS. Acepta un texto o una lista. */
export function cleanFeels(values, options) {
  const out = [];
  for (const value of Array.isArray(values) ? values : [values]) {
    const found = cleanLabel(value, options);
    if (found && !out.includes(found)) out.push(found);
  }
  return out.slice(0, MAX_FEELS);
}

/**
 * Cómo se siente tu canción: sensación rítmica, interpretación y género.
 * by: "gemini" (lo oyó al analizar la canción) o "manual" (lo elegiste tú). null si no hay nada.
 */
export function cleanSongFeel(raw, genres) {
  if (!raw || typeof raw !== "object") return null;
  const feel = { rhythm: cleanFeels(raw.rhythm, RHYTHM_FEELS), voice: cleanFeels(raw.voice, VOCAL_STYLES), genre: cleanLabel(raw.genre, genres || []), by: raw.by === "manual" ? "manual" : "gemini" };
  return feel.rhythm.length || feel.voice.length || feel.genre ? feel : null;
}

const known = value => value && value !== "Otro";
const overlap = (a = [], b = []) => a.length && b.length ? a.some(value => b.includes(value)) : null;

/** Tu género: el de cómo se siente tu canción o, si no, el del artista del proyecto. */
export const ownGenre = (artist = {}, feel = null) => feel?.genre || artist?.genre || "";

/** En qué coincide con tu proyecto: true, false o null cuando falta uno de los dos datos. */
export function referenceMatches(ref, artist = {}, feel = null) {
  const same = (a, b) => known(a) && known(b) ? a === b : null;
  return {
    rhythm: overlap(ref?.rhythm, feel?.rhythm),
    voice: overlap(ref?.voice, feel?.voice),
    genre: same(ref?.genre, ownGenre(artist, feel)),
    type: same(ref?.videoType, artist?.type),
  };
}

// La sensación y la interpretación pesan más que el género y el tipo: el género suma, pero nunca descarta.
const WEIGHTS = { rhythm: 2, voice: 2, genre: 1, type: 1 };

/**
 * Orden de las tarjetas: primero las que más coinciden con tu canción (sensación, interpretación, género y tipo
 * de videoclip), y entre iguales la de tempo más cercano. Lo que no se sabe no suma ni resta.
 */
export function rankReferences(refs, bpm, artist = {}, feel = null) {
  const score = ref => Object.entries(referenceMatches(ref, artist, feel)).reduce((sum, [key, value]) => sum + (value === true ? WEIGHTS[key] : 0), 0);
  const distance = ref => Math.abs(tempoDelta(ref.bpm, bpm)?.delta ?? 999);
  return refs.map((ref, index) => ({ ref, index }))
    .sort((a, b) => score(b.ref) - score(a.ref) || distance(a.ref) - distance(b.ref) || a.index - b.index)
    .map(item => item.ref);
}

/** Si la referencia trae algo para comparar con tu canción además del tempo (sensación, interpretación, género o videoclip). */
export function comparable(ref) {
  return Boolean(ref?.rhythm?.length || ref?.voice?.length || known(ref?.genre) || ref?.videoType);
}

/**
 * Lo que la IA dijo de canciones que llegaron sin esos datos (Deezer, GetSongBPM): se suma a cada una por su id,
 * solo con palabras de las listas cerradas. Lo que ya traía la canción no se cambia.
 */
export function addDescriptions(songs, result, { genres = [], types = [] } = {}) {
  const byId = new Map();
  for (const item of Array.isArray(result?.songs) ? result.songs : []) {
    const id = String(item?.id ?? "").trim();
    if (id && !byId.has(id)) byId.set(id, item);
  }
  return songs.map(song => {
    const said = byId.get(String(song.id));
    if (!said || comparable(song)) return song;
    const out = { ...song };
    const rhythm = cleanFeels(said.rhythm, RHYTHM_FEELS);
    const voice = cleanFeels(said.voice, VOCAL_STYLES);
    const genre = cleanLabel(said.genre, genres);
    const videoType = cleanLabel(said.videoType, types);
    if (rhythm.length) out.rhythm = rhythm;
    if (voice.length) out.voice = voice;
    if (genre) out.genre = genre;
    if (videoType) out.videoType = videoType;
    return out;
  });
}

const lower = values => values.map(value => value.toLowerCase()).join(", ");

/**
 * En qué se parece la referencia a tu canción y en qué no, dato por dato, con de dónde sale cada uno:
 * mark "oido" (Gemini escuchó el videoclip) o "inferido" (lo dijo la búsqueda web). Lo que falta va en unknown.
 */
export function compareReference(ref, artist = {}, feel = null) {
  const matches = referenceMatches(ref, artist, feel);
  const heard = ref?.heard === true;
  const mine = { rhythm: feel?.rhythm || [], voice: feel?.voice || [], genre: ownGenre(artist, feel), type: artist?.type || "" };
  const facts = [
    { key: "rhythm", label: "sensación", value: ref?.rhythm?.length ? lower(ref.rhythm) : "", own: mine.rhythm.length ? lower(mine.rhythm) : "", mark: heard ? "oido" : "inferido", whose: "tu canción" },
    { key: "voice", label: "interpretación", value: ref?.voice?.length ? lower(ref.voice) : "", own: mine.voice.length ? lower(mine.voice) : "", mark: heard ? "oido" : "inferido", whose: "tu canción" },
    { key: "genre", label: "género", value: known(ref?.genre) ? ref.genre.toLowerCase() : "", own: known(mine.genre) ? mine.genre.toLowerCase() : "", mark: "inferido", whose: "tu canción" },
    { key: "type", label: "videoclip", value: ref?.videoType ? ref.videoType.toLowerCase() : "", own: mine.type ? mine.type.toLowerCase() : "", mark: "inferido", whose: "tu proyecto" },
  ];
  const alike = [], unlike = [], unknown = [];
  for (const fact of facts) {
    if (matches[fact.key] === true) alike.push({ ...fact, text: fact.label + " " + fact.value });
    else if (matches[fact.key] === false) unlike.push({ ...fact, text: fact.label + " " + fact.value + " (" + fact.whose + ": " + fact.own + ")" });
    else unknown.push(fact.label + (fact.value ? " (falta el dato de " + fact.whose + ")" : ""));
  }
  return { alike, unlike, unknown };
}

/** Lo pegado desde Gemini por fuera: el objeto { songs: [...] } aunque venga con texto o ``` alrededor. */
export function parsePastedSongs(pasted) {
  const raw = String(pasted || "");
  const first = raw.indexOf("{");
  const last = raw.lastIndexOf("}");
  if (first < 0 || last <= first) return null;
  try {
    const data = JSON.parse(raw.slice(first, last + 1));
    return data && Array.isArray(data.songs) ? data : null;
  } catch {
    return null;
  }
}

/** Plantilla de la respuesta, para pedirla por fuera con la forma exacta. */
export const SONGS_TEMPLATE = { songs: [{ artist: "", title: "", bpm: 0, source: "", genre: "", videoType: "", rhythm: [], voice: [], reason: "" }] };

/** «Escuchar estas 3»: Gemini mira pocos fotogramas, porque importa el audio. */
export const LISTEN_FPS = 0.2;
/** Duración supuesta si YouTube no dio la del videoclip. */
export const LISTEN_DEFAULT_SECONDS = 240;

/**
 * Tokens de entrada estimados para que Gemini oiga un videoclip: 258 por fotograma y 32 por segundo de audio
 * (cifras de la documentación de Gemini), más unos 400 del pedido. Es una estimación: el gasto real queda en Gastos de IA.
 */
export function listenTokens(seconds) {
  const length = Number(seconds) > 0 ? Number(seconds) : LISTEN_DEFAULT_SECONDS;
  return Math.round(length * (LISTEN_FPS * 258 + 32) + 400);
}

/** «PT3M45S» (duración de YouTube) en segundos; 0 si no se entiende. */
export function isoSeconds(value) {
  const match = String(value || "").match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  return match ? (Number(match[1] || 0) * 3600) + (Number(match[2] || 0) * 60) + Number(match[3] || 0) : 0;
}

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

/** En qué coincide con tu proyecto: true, false o null cuando falta uno de los dos datos. */
export function referenceMatches(ref, artist = {}) {
  const same = (a, b) => a && b && a !== "Otro" && b !== "Otro" ? a === b : null;
  return { genre: same(ref?.genre, artist.genre), type: same(ref?.videoType, artist.type) };
}

/**
 * Orden de las tarjetas: primero las que más coinciden con tu proyecto (género y tipo de videoclip),
 * y entre iguales la de tempo más cercano. Lo que no se sabe no suma ni resta.
 */
export function rankReferences(refs, bpm, artist = {}) {
  const score = ref => Object.values(referenceMatches(ref, artist)).filter(value => value === true).length;
  const distance = ref => Math.abs(tempoDelta(ref.bpm, bpm)?.delta ?? 999);
  return refs.map((ref, index) => ({ ref, index }))
    .sort((a, b) => score(b.ref) - score(a.ref) || distance(a.ref) - distance(b.ref) || a.index - b.index)
    .map(item => item.ref);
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
export const SONGS_TEMPLATE = { songs: [{ artist: "", title: "", bpm: 0, source: "", genre: "", videoType: "", reason: "" }] };

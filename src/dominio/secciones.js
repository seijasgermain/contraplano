// Tipos fijos de sección de una canción: los usa el análisis de la canción, el desglose de la referencia
// y la adaptación de la composición (tu coro sigue al coro de la referencia).
import { nameKey } from "./texto.js";

export const SONG_SECTIONS = ["intro", "verso", "precoro", "coro", "puente", "instrumental", "final"];

const GUESS = [
  ["precoro", /\b(pre ?coro|pre ?chorus|pre ?estribillo)\b/],
  ["coro", /\b(coro|estribillo|chorus|hook|gancho)\b/],
  ["verso", /\b(verso|estrofa|verse)\b/],
  ["puente", /\b(puente|bridge)\b/],
  ["intro", /\b(intro|introduccion|inicio)\b/],
  ["final", /\b(final|outro|cierre|coda)\b/],
  ["instrumental", /\b(instrumental|solo|interludio|break|drop)\b/],
];

/** El tipo de una sección: el que trae si es de la lista o el que se deduce de su nombre («Estribillo 2» → coro). */
export function sectionType(value, name = "") {
  const given = nameKey(value);
  const found = SONG_SECTIONS.find(type => nameKey(type) === given);
  if (found) return found;
  const words = nameKey(name);
  return GUESS.find(([, pattern]) => pattern.test(words))?.[0] || "";
}

/** Beats que dura un corte con ese BPM, al medio beat (lo calcula la app; no lo dice la IA). */
export function beatsOf(duration, bpm) {
  if (!(bpm > 0) || !(duration > 0)) return 0;
  return Math.max(0.5, Math.round(duration * bpm / 60 * 2) / 2);
}

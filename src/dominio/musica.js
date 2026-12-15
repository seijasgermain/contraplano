// Música de fondo de un narrativo (lienzo de Serie 12a–12c): sin música, continua (una pieza para todo el video,
// que se calla en los cortes elegidos y cambia de sentimiento por tramos) o por corte (piezas del largo exacto de
// los cortes seguidos que la comparten). Los efectos siguen siendo por corte (texto vacío = sin efecto).
// Funciones puras: las usan la app y las pruebas unitarias.

export const MODOS_MUSICA = { none: "Sin música", continuous: "Continua", cut: "Por corte" };
export const modoMusica = (v) => (Object.hasOwn(MODOS_MUSICA, v) ? v : "continuous");

/** Los sentimientos más usados en cine, con cómo se le piden a Eleven Music (en inglés). */
export const SENTIMIENTOS = {
  triste: ["Triste", "sad, melancholic"],
  alegre: ["Alegre", "joyful, uplifting"],
  nostalgica: ["Nostálgica", "nostalgic, bittersweet"],
  energica: ["Enérgica", "energetic, driving"],
  suspenso: ["Suspenso", "suspenseful, building"],
  tension: ["Tensión", "tense, ominous"],
  romantica: ["Romántica", "romantic, tender"],
  epica: ["Épica", "epic, heroic"],
  calma: ["Calma", "calm, peaceful"],
  misterio: ["Misterio", "mysterious, eerie"],
};
export const sentimiento = (v) => (Object.hasOwn(SENTIMIENTOS, v) ? v : "");

/** Qué música lleva un corte en el modo «por corte». */
export const MUSICA_CORTE = { new: "Música nueva", follow: "Sigue la anterior", none: "Sin música" };
export const musicaDelCorte = (v) => (Object.hasOwn(MUSICA_CORTE, v) ? v : "");

const pad2 = (n) => String(n).padStart(2, "0");
const mmss = (s) => Math.floor(s / 60) + ":" + pad2(Math.round(s % 60));

/**
 * Piezas del modo «por corte»: cada «Música nueva» abre una pieza; los «Sigue la anterior» siguientes la alargan.
 * Un corte sin dato se toma como «Sigue la anterior» (o «Música nueva» si es el primero).
 * @param {{ index: number, start: number, end: number }[]} cortes del guion, en orden
 * @param {(index: number) => { music?: string, musicPrompt?: string, mood?: string } | undefined} audioDe
 * @returns {{ key: string, desde: number, hasta: number, cortes: number[], prompt: string, mood: string }[]}
 */
export function piezasPorCorte(cortes, audioDe) {
  const piezas = [];
  let actual = null;
  for (const c of cortes) {
    const a = audioDe(c.index) || {};
    const m = musicaDelCorte(a.music) || "follow";
    if (m === "none") { actual = null; continue; }
    // «Sigue la anterior» después de un corte sin música (o en el primero) empieza una pieza nueva.
    if (m === "new" || !actual) {
      actual = { key: "music:" + c.index, desde: c.start, hasta: c.end, cortes: [c.index], prompt: String(a.musicPrompt || ""), mood: sentimiento(a.mood) };
      piezas.push(actual);
    } else {
      actual.hasta = c.end;
      actual.cortes.push(c.index);
    }
  }
  return piezas;
}

/** Tramos en que suena la música continua: todo el video menos los cortes callados (los vecinos se juntan). */
export function tramosContinua(cortes, callados, duracion) {
  const silencio = new Set(callados || []);
  const tramos = [];
  let desde = 0;
  for (const c of cortes) {
    if (!silencio.has(c.index)) continue;
    if (c.start > desde + 0.05) tramos.push({ desde, hasta: c.start });
    desde = Math.max(desde, c.end);
  }
  if (duracion > desde + 0.05) tramos.push({ desde, hasta: duracion });
  return tramos;
}

/**
 * Sentimiento de la música continua por tramos: cada cambio empieza en un corte y dura hasta el siguiente cambio.
 * @param {Record<string, string>} cambios { "1": "nostalgica", "4": "suspenso" }
 */
export function tramosSentimiento(cortes, cambios, duracion) {
  const lista = cortes.filter(c => sentimiento(cambios?.[c.index])).map(c => ({ corte: c.index, desde: c.start, mood: cambios[c.index] }));
  return lista.map((x, i) => ({ ...x, hasta: lista[i + 1]?.desde ?? duracion }));
}

/** Lo que se le pide a Eleven Music: el prompt y, aparte, el sentimiento (por tramos si cambia). */
export function promptMusica(prompt, tramos) {
  const base = String(prompt || "").trim();
  const con = tramos.filter(t => t.mood);
  if (!con.length) return base;
  if (con.length === 1) return base + "\nMood: " + SENTIMIENTOS[con[0].mood][1] + ".";
  return base + "\nMood changes: " + con.map(t => mmss(t.desde) + " " + SENTIMIENTOS[t.mood][1]).join("; ") + ".";
}

/** «musica-cortes-01-03» o «musica-corte-04». */
export function nombrePieza(cortes) {
  if (!cortes.length) return "musica";
  return cortes.length === 1 ? "musica-corte-" + pad2(cortes[0]) : "musica-cortes-" + pad2(cortes[0]) + "-" + pad2(cortes[cortes.length - 1]);
}

/** «Cortes 01–03» / «Corte 04». */
export function textoPieza(cortes) {
  return cortes.length === 1 ? "Corte " + pad2(cortes[0]) : "Cortes " + pad2(cortes[0]) + "–" + pad2(cortes[cortes.length - 1]);
}

/** Lee la parte de música del plan de audio sin confiar en ella. */
export function leerMusicaDelPlan(plan) {
  const callados = Array.isArray(plan?.silent) ? [...new Set(plan.silent.filter(n => Number.isInteger(n) && n > 0 && n < 1000))].sort((a, b) => a - b) : [];
  const moods = {};
  for (const [k, v] of Object.entries(plan?.moods && typeof plan.moods === "object" ? plan.moods : {})) if (/^\d{1,3}$/.test(k) && sentimiento(v)) moods[k] = v;
  return { musicMode: modoMusica(plan?.musicMode), silent: callados, moods };
}

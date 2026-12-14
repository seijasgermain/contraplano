// Datos de la lista de cortes (rediseño v3): agrupar por escena, estado de cada corte y qué pestaña abrir.
// Funciones puras, sin DOM: se prueban en tests/unitarias/cortes.test.js.

/** @typedef {"used" | "stale" | "made" | "copied" | "pending"} EstadoPrompt */

/**
 * Estado de una pieza del corte para su chip (IMG, VID).
 * @param {"used" | "stale" | "copied" | "pending"} prompt estado del prompt (usado, cambió, copiado, pendiente)
 * @param {number} archivos cuántos archivos se generaron en la app
 * @returns {EstadoPrompt}
 */
export function estadoPieza(prompt, archivos) {
  if (prompt === "used" || prompt === "stale") return prompt;
  if (archivos > 0) return "made";
  return prompt;
}

export const TEXTO_ESTADO = { used: "usado", stale: "cambió", made: "generado", copied: "copiado", pending: "pendiente", none: "no lleva" };

/**
 * Un corte está listo cuando sus prompts de imagen y de video están usados.
 * @param {{ img: EstadoPrompt, vid: EstadoPrompt }} e
 */
export const corteListo = (e) => e.img === "used" && e.vid === "used";

/**
 * Agrupa los cortes por escena, en orden. Un corte sin escena válida va a una escena propia al final.
 * @template {{ index: number, chapter: number }} C
 * @param {C[]} cortes
 * @param {{ title: string }[]} escenas
 * @returns {{ numero: number, titulo: string, cortes: C[] }[]}
 */
export function agruparPorEscena(cortes, escenas) {
  const grupos = new Map();
  for (const corte of cortes) {
    const clave = Number.isInteger(corte.chapter) && escenas[corte.chapter] ? corte.chapter : -1;
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(corte);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => (a === -1) - (b === -1) || a - b)
    .map(([clave, lista]) => ({ numero: clave + 1, titulo: clave === -1 ? "Sin escena" : escenas[clave].title, cortes: lista }));
}

/**
 * La pestaña que se abre al entrar a un corte: el siguiente paso pendiente.
 * @param {{ img: EstadoPrompt, vid: EstadoPrompt, lip: EstadoPrompt | "none" }} e
 * @returns {"image" | "animation" | "lipsync"}
 */
export function pestanaInicial(e) {
  if (e.img !== "used") return "image";
  if (e.vid !== "used") return "animation";
  if (e.lip !== "none" && e.lip !== "made" && e.lip !== "used") return "lipsync";
  return "image";
}

/** Cuenta palabras de un prompt (para «Prompt · 38 palabras»). */
export const palabras = (texto) => (String(texto || "").trim().match(/\S+/g) || []).length;

/**
 * Filtro de la lista: todos, pendientes (no listos) o listos.
 * @param {"all" | "pending" | "ready"} filtro
 * @param {boolean} listo
 */
export const pasaFiltro = (filtro, listo) => filtro === "all" || (filtro === "ready" ? listo : !listo);

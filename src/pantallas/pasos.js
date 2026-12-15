// Pasos del proceso (rediseño v3): Idea · Guion · Reparto · Cortes (· Audio en narrativos) · Final (ver y exportar).
// Cada paso lleva una insignia corta con su dato clave, para saber cómo va sin entrar.
// Funciones puras: reciben datos ya calculados por la app y devuelven texto; se prueban en tests/unitarias.

/** @typedef {{ text: string, tone: "" | "done" | "warn" }} Insignia */

/** Paso de la barra al que pertenece cada etapa interna de la app. */
export const PASO_DE_ETAPA = { reference: "idea", story: "idea", proposal: "guion", cast: "reparto", prompts: "cortes", audio: "audio", final: "final" };

export const NOMBRE_PASO = { idea: "Idea", guion: "Guion", reparto: "Reparto", cortes: "Cortes", audio: "Audio", final: "Final" };

const faltan = (n) => (n === 1 ? "1 falta" : n + " faltan");

/**
 * @param {{
 *   musical: boolean,
 *   idea: { missing: number },
 *   guion: { plan: boolean, current: boolean, approved: boolean },
 *   reparto: { available: boolean, pending: number },
 *   cortes: { available: boolean, total: number, ready: number },
 *   audio: { available: boolean, done: boolean, optional?: boolean },
 *   final?: { available: boolean, complete: boolean, changed?: boolean },
 * }} d
 * @returns {Record<string, Insignia>}
 */
export function insigniasDePasos(d) {
  const vacia = { text: "", tone: "" };
  const out = {
    idea: d.idea.missing ? { text: faltan(d.idea.missing), tone: "warn" } : { text: "✓", tone: "done" },
    guion: !d.guion.plan ? vacia : !d.guion.current ? { text: "cambió", tone: "warn" } : d.guion.approved ? { text: "✓", tone: "done" } : { text: "revisar", tone: "warn" },
    reparto: !d.reparto.available ? vacia : d.reparto.pending ? { text: faltan(d.reparto.pending), tone: "warn" } : { text: "✓", tone: "done" },
    cortes: !d.cortes.available || !d.cortes.total ? vacia : { text: d.cortes.ready + "/" + d.cortes.total, tone: d.cortes.ready === d.cortes.total ? "done" : "" },
  };
  if (!d.musical) out.audio = d.audio.optional ? { text: "opcional", tone: "" } : !d.audio.available ? vacia : d.audio.done ? { text: "✓", tone: "done" } : vacia;
  const f = d.final;
  out.final = !f?.available ? vacia : f.changed ? { text: "cambió", tone: "warn" } : f.complete ? { text: "▷", tone: "done" } : vacia;
  return out;
}

/**
 * Línea bajo el nombre del proyecto: «Paso 4 de 4 · 2 de 8 cortes listos».
 * @param {string} etapa etapa interna (reference, story, proposal, cast, prompts, audio)
 * @param {boolean} musical
 * @param {{ total: number, ready: number }} cortes
 * @param {boolean} [sinAudio] sin narración: Audio es opcional y no cuenta como paso (salvo si estás en él)
 */
export function lineaDelPaso(etapa, musical, cortes, sinAudio = false) {
  // Final no es un paso más: es donde se ve y se exporta lo hecho.
  if (PASO_DE_ETAPA[etapa] === "final") return "Final · ver y exportar";
  const enAudio = PASO_DE_ETAPA[etapa] === "audio";
  const pasos = musical || (sinAudio && !enAudio) ? ["idea", "guion", "reparto", "cortes"] : ["idea", "guion", "reparto", "cortes", "audio"];
  const paso = PASO_DE_ETAPA[etapa] || "idea";
  const base = "Paso " + (pasos.indexOf(paso) + 1) + " de " + pasos.length + " · " + NOMBRE_PASO[paso];
  if (paso === "cortes" && cortes.total) return base + " · " + cortes.ready + " de " + cortes.total + " listos";
  return base;
}

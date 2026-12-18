// Reglas del registro del proyecto: historial de acciones y gastos de IA. Funciones puras (reciben la hora).
import { aiCost } from "../../compartido/precios.js";
import { MAX_AI_USAGE, MAX_HISTORY } from "./proyecto.js";

const redondeo = (valor) => Math.round(valor * 1e6) / 1e6;

/** Anota una acción. Si es la misma que la última de hace menos de 2 minutos, solo actualiza su hora. */
export function anotarAccion(history, text, at, ahora = Date.parse(at)) {
  const last = history[history.length - 1];
  if (last && last.text === text && ahora - Date.parse(last.at) < 120000) last.at = at;
  else history.push({ at, text: text.slice(0, 300) });
  if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY);
  return history;
}

/** Gasto de una IA de texto según los tokens de su respuesta; null si no informó uso. */
export function gastoDeIA({ provider, model, payload, purpose, search = false }, at) {
  const { input, output, cost } = aiCost(provider, model, payload, at);
  if (!input && !output) return null;
  return { at, provider, model, purpose: purpose || "Consulta de IA", input, output, cost, search: Boolean(search) };
}

/** Gasto de una imagen o un video de WaveSpeed. */
export const gastoDeWaveSpeed = ({ model, purpose, units, unit, cost }, at) =>
  ({ at, provider: "wavespeed", model, purpose, input: units, output: 0, cost: redondeo(cost), unit });

/** Gasto de una toma de MAGI-2 hecha por lote directo con Sand AI. */
export const gastoDeSand = ({ model, purpose, units, cost }, at) =>
  ({ at, provider: "sand", model, purpose, input: units, output: 0, cost: redondeo(cost), unit: "segundos" });

/** Gasto de ElevenLabs (voz, efectos o música), con sus créditos. */
export const gastoDeElevenLabs = ({ model, purpose, units, unit, credits, cost }, at) => ({
  at, provider: "elevenlabs", model, purpose, input: Math.max(0, Math.round(units)), output: 0,
  cost: Number.isFinite(cost) ? redondeo(cost) : null, unit, credits: Number.isFinite(credits) && credits > 0 ? Math.round(credits) : 0,
});

/** Agrega el gasto a la lista del proyecto, quedándose con los últimos 500. */
export function anotarGasto(lista, gasto) {
  lista.push(gasto);
  if (lista.length > MAX_AI_USAGE) lista.splice(0, lista.length - MAX_AI_USAGE);
  return lista;
}

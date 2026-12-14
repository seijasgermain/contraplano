// Cortes: rangos, colores de sección y textos de tiempo de la línea de cortes.
// Sacado de app.js sin cambiar el código (Etapa 4). Sin DOM ni estado: se prueba en tests/unitarias.
import { joinWords, pad2 } from "./texto.js";

export const secondsText = (value) => (Math.round(value * 10) / 10).toLocaleString("es-PE") + " s";

export function gapWarning(gaps) {
  const names = gaps.map(info => info.label);
  const list = names.length > 1 ? names.slice(0, -1).join(", ") + " y " + names[names.length - 1] : names[0];
  return "El prompt no describe " + list + ". La foto va igual como referencia, pero si el texto no la menciona, la herramienta puede ignorarla o mezclarla. Ajusta el prompt o vuelve a escribirlo con IA.";
}

// «01–04, 06 y 08»: los cortes seguidos se juntan para que la fila no se alargue.
export function cutRange(cuts) {
  const numbers = [...new Set(cuts.map(cut => cut.index))].sort((a, b) => a - b);
  const runs = [];
  for (const number of numbers) {
    const last = runs.at(-1);
    if (last && number === last[1] + 1) last[1] = number;
    else runs.push([number, number]);
  }
  const parts = runs.flatMap(([from, to]) => to - from >= 2 ? [pad2(from) + "–" + pad2(to)] : from === to ? [pad2(from)] : [pad2(from), pad2(to)]);
  return (numbers.length === 1 ? "corte " : "cortes ") + joinWords(parts);
}

// Texto del aviso al guardar un video o lipsync.
export function savedVideoText(what, saved) {
  if (saved.takeText) return saved.takeText;
  if (saved.full) return what + " guardado como " + saved.file + ", exacto al corte (" + secondsText(saved.dur) + ")." +
    (saved.short ? " Ojo: el video no alcanzaba para todo el corte." : "") + " El completo (" + secondsText(saved.full.dur) + ") quedó como " + saved.full.file + ".";
  if (saved.trimNote) return what + " guardado como " + saved.file + ", sin recortar: " + saved.trimNote + ". Recórtalo al editar.";
  return what + " guardado como " + saved.file + "." + (saved.short ? " Ojo: dura " + secondsText(saved.dur) + ", menos que el corte." : "");
}

export const CUTBAR_COLORS = ["#7d68a8", "#b0607a", "#5d7299", "#4f8f7c", "#9a8350", "#a0694f"];

// Un color por tipo de sección: «Coro» y «Coro 2» comparten color.
export function sectionColor(name, chapter) {
  const key = String(name || "").toLowerCase().replace(/[\d\s.#-]+/g, "");
  let hash = 0;
  for (const char of key || String(chapter)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return CUTBAR_COLORS[hash % CUTBAR_COLORS.length];
}

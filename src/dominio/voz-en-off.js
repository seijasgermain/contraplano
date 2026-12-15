// Narración del video: sin narración, por corte (un trozo por corte, como siempre) o continua (voz en off).
// La continua es un texto en párrafos que corre sobre todo el video, por encima de los cortes. Cada párrafo
// entra en un segundo («entra en el corte 03») y dura lo que mide su audio o, si aún no hay, lo estimado.
// Donde alguien habla en cuadro (diálogo o lipsync) la voz en off no debe pisarlo: se avisa y se puede partir ahí.
// Funciones puras: se prueban en tests/unitarias/voz-en-off.test.js.

import { plain } from "./texto.js";

export const NARRACIONES = { none: "Sin narración", cut: "Por corte", continuous: "Continua" };
export const MAX_PARRAFOS = 40;
const PPS = { es: 2.5, en: 2.7 };
const RESPIRO = 0.4;
const MAX_PALABRAS = 70;

const r1 = (n) => Math.round(n * 10) / 10;
const palabrasDe = (texto) => plain(texto).match(/[\p{L}\p{N}]+/gu) || [];

/** Modo de narración válido; los proyectos de antes son «por corte». */
export const modoNarracion = (valor) => (Object.hasOwn(NARRACIONES, valor) ? valor : "cut");

/** Segundos aproximados que toma leer el texto a un ritmo natural. */
export function segundosDeTexto(texto, lang = "es") {
  const n = palabrasDe(texto).length;
  return n ? r1(n / (PPS[lang] || 2.5)) : 0;
}

/** Corte en el que cae un segundo del video. */
export function corteEn(cortes, segundo) {
  return cortes.find((c) => segundo >= c.start - 0.001 && segundo < c.end - 0.001) || cortes.at(-1) || null;
}

/**
 * Lee los párrafos guardados (de un archivo o de otra versión) y deja solo lo válido, en orden de entrada.
 * @param {unknown} raw
 * @param {number} duracion segundos del video
 */
export function leerParrafos(raw, duracion = Infinity) {
  if (!Array.isArray(raw)) return [];
  const vistos = new Set();
  return raw.slice(0, MAX_PARRAFOS).flatMap((p) => {
    if (!p || typeof p !== "object") return [];
    const id = /^v\d{1,3}$/.test(p.id) ? p.id : "";
    if (!id || vistos.has(id)) return [];
    vistos.add(id);
    const at = Number(p.at);
    return [{ id, text: String(p.text || "").slice(0, 3000), at: Number.isFinite(at) ? r1(Math.min(Math.max(0, at), Math.max(0, duracion - 0.5))) : 0 }];
  }).sort((a, b) => a.at - b.at);
}

/** Id libre para un párrafo nuevo. */
export function idNuevo(parrafos) {
  const usados = new Set(parrafos.map((p) => p.id));
  for (let n = 1; n <= 999; n += 1) if (!usados.has("v" + n)) return "v" + n;
  return "v" + Date.now() % 1000;
}

/**
 * Junta la narración por corte en párrafos. Un párrafo se corta antes de un corte donde alguien habla, o cuando ya
 * es largo. Entra un poco después del inicio de su primer corte.
 * @param {{ index: number, start: number, end: number }[]} cortes
 * @param {(c: object) => string} textoDe narración del corte en ese idioma
 * @param {(c: object) => boolean} hablan si en el corte alguien habla en cuadro
 */
export function parrafosDesdeCortes(cortes, textoDe, hablan = () => false) {
  const out = [];
  let actual = null;
  for (const c of cortes) {
    const texto = plain(textoDe(c));
    if (hablan(c) || !texto) {
      if (hablan(c)) actual = null;
      continue;
    }
    if (!actual || palabrasDe(actual.text).length + palabrasDe(texto).length > MAX_PALABRAS) {
      actual = { id: "v" + (out.length + 1), text: texto, at: r1(c.start + 0.2) };
      out.push(actual);
    } else actual.text += " " + texto;
  }
  return out.slice(0, MAX_PARRAFOS);
}

/**
 * Reparte la voz en off por los cortes que cubre cada párrafo, según el tiempo (para volver a «por corte»).
 * @returns {Record<number, string>} índice del corte → texto
 */
export function repartirEnCortes(parrafos, cortes, lang = "es", duracionDe = () => 0) {
  const out = {};
  for (const p of parrafos) {
    const palabras = plain(p.text).split(/\s+/).filter(Boolean);
    if (!palabras.length) continue;
    const largo = duracionDe(p) || segundosDeTexto(p.text, lang) || 1;
    const fin = p.at + largo;
    let i = 0;
    for (const c of cortes) {
      const desde = Math.max(c.start, p.at);
      const hasta = Math.min(c.end, fin);
      if (hasta <= desde) continue;
      const cuantas = c.end >= fin ? palabras.length - i : Math.round(((hasta - p.at) / largo) * palabras.length) - i;
      if (cuantas <= 0) continue;
      const trozo = palabras.slice(i, i + cuantas).join(" ");
      i += cuantas;
      out[c.index] = out[c.index] ? out[c.index] + " " + trozo : trozo;
    }
    if (i < palabras.length) {
      const ultimo = corteEn(cortes, p.at)?.index;
      if (ultimo) out[ultimo] = ((out[ultimo] || "") + " " + palabras.slice(i).join(" ")).trim();
    }
  }
  return out;
}

/**
 * Revisa la voz en off sobre el video: dónde va cada párrafo, si se pisa con quien habla, con el siguiente
 * párrafo o con el final, y si cabe en total.
 * @param {{ id: string, text: string, at: number }[]} parrafos
 * @param {{ index: number, start: number, end: number }[]} cortes
 * @param {{ lang?: string, duracion?: (p: object) => number, hablan?: (c: object) => boolean }} o
 */
export function repasar(parrafos, cortes, o = {}) {
  const lang = o.lang || "es";
  const hablan = o.hablan || (() => false);
  const total = cortes.length ? cortes.at(-1).end : 0;
  const conVoz = cortes.filter((c) => hablan(c));
  const ordenados = [...parrafos].filter((p) => plain(p.text)).sort((a, b) => a.at - b.at);
  const lista = ordenados.map((p, i) => {
    const medido = o.duracion?.(p) || 0;
    const largo = medido || segundosDeTexto(p.text, lang);
    const desde = r1(p.at);
    const hasta = r1(p.at + largo);
    const siguiente = ordenados[i + 1];
    const pisa = conVoz.filter((c) => c.start < hasta - 0.05 && c.end > desde + 0.05).map((c) => c.index);
    return {
      id: p.id, desde, hasta, largo: r1(largo), medido: Boolean(medido),
      corte: corteEn(cortes, p.at)?.index || 0,
      pisa,
      choca: siguiente ? r1(Math.max(0, hasta + RESPIRO - siguiente.at)) : 0,
      pasaDelFinal: r1(Math.max(0, hasta - total)),
    };
  });
  const voz = r1(lista.reduce((s, p) => s + p.largo, 0));
  const hablado = r1(conVoz.reduce((s, c) => s + (c.end - c.start), 0));
  const libre = r1(Math.max(0, total - hablado));
  const problemas = lista.filter((p) => p.pisa.length || p.choca > 0.05 || p.pasaDelFinal > 0.05).length;
  return { parrafos: lista, voz, libre, total, cabe: voz <= libre + 0.05 && !problemas, problemas };
}

/**
 * Parte un párrafo en el segundo donde empieza alguien a hablar: lo que alcanza a decirse antes queda,
 * el resto entra después de ese corte. Corta en el final de una frase si hay una cerca.
 * @returns {[string, string]}
 */
export function partirTexto(texto, proporcion) {
  const palabras = plain(texto).split(/\s+/).filter(Boolean);
  if (palabras.length < 2) return [palabras.join(" "), ""];
  let corte = Math.min(palabras.length - 1, Math.max(1, Math.round(palabras.length * proporcion)));
  for (let d = 0; d <= 4; d += 1) {
    if (corte - d >= 1 && /[.!?;:…]$/.test(palabras[corte - d - 1])) { corte -= d; break; }
    if (corte + d < palabras.length && /[.!?;:…]$/.test(palabras[corte + d - 1])) { corte += d; break; }
  }
  return [palabras.slice(0, corte).join(" "), palabras.slice(corte).join(" ")];
}

/** Palabras que caben en los segundos libres del video (para pedírselo a la IA). */
export const palabrasQueCaben = (segundos, lang = "es") => Math.max(10, Math.floor(segundos * (PPS[lang] || 2.5) * 0.9));

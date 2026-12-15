// Diálogo en líneas (modo Serie, fase 1): cada corte puede tener varias líneas, cada una dicha por un personaje.
// Cada línea guarda QUÉ se dice y CÓMO se dice. El «cómo» se elige una vez y sale en dos formas:
//   · una indicación en español para leerla quien la graba (teleprompter);
//   · el texto con etiquetas para ElevenLabs (v4/v3): [etiqueta] en inglés, «…» para la pausa y MAYÚSCULAS para la fuerza.
// Funciones puras, sin DOM: se prueban en tests/unitarias/dialogo.test.js.

import { nameKey, pad2, plain, shortText } from "./texto.js";

/** Emoción o intención: etiqueta en español (neutra en género) y su etiqueta para ElevenLabs. */
export const EMOCIONES = {
  calma: { es: "Con calma", tag: "calm" },
  alegria: { es: "Con alegría", tag: "happy" },
  emocion: { es: "Con entusiasmo", tag: "excited" },
  curiosidad: { es: "Con curiosidad", tag: "curious" },
  sorpresa: { es: "Con sorpresa", tag: "surprised" },
  nervios: { es: "Con nervios", tag: "nervous" },
  miedo: { es: "Con miedo", tag: "scared" },
  tristeza: { es: "Con tristeza", tag: "sad" },
  enojo: { es: "Con enojo", tag: "angry" },
  ironia: { es: "Con ironía", tag: "sarcastic" },
  ternura: { es: "Con ternura", tag: "tender" },
};

/** Volumen: susurro y grito son etiquetas de ElevenLabs; «normal» no agrega nada. */
export const VOLUMENES = {
  susurro: { es: "Susurrando", tag: "whispers" },
  bajo: { es: "Voz baja", tag: "quietly" },
  normal: { es: "Volumen normal", tag: "" },
  alto: { es: "Voz alta", tag: "loudly" },
  grito: { es: "Gritando", tag: "shouting" },
};

/** Ritmo: cambia la velocidad de ElevenLabs (0.7–1.2) y el cálculo de cuánto dura la línea. */
export const RITMOS = {
  lento: { es: "Despacio", speed: 0.85, factor: 0.82 },
  normal: { es: "Ritmo normal", speed: 1, factor: 1 },
  rapido: { es: "Rápido", speed: 1.15, factor: 1.18 },
};

/** Palabras por segundo a ritmo normal, por idioma (las mismas que usa la narración). */
export const PALABRAS_POR_SEGUNDO = { es: 2.5, en: 2.7 };

export const MAX_LINEAS = 12;
const PAUSA = 0.4;
const RESPIRO = 0.15;
export const LINEA_ID = /^l\d{1,2}$/;

/** Una línea vacía, lista para escribir. */
export function lineaNueva(id, quien = "") {
  return { id, who: quien, text: "", how: { emocion: "", volumen: "normal", ritmo: "normal", pausa: "", fuerza: "" }, nota: "", eleven: "" };
}

/** Siguiente id libre (l1, l2…) de un corte. */
export function siguienteId(lineas) {
  let n = 1;
  while (lineas.some((l) => l.id === "l" + n)) n++;
  return "l" + n;
}

/** Limpia una línea leída del proyecto. null si no sirve. */
export function limpiarLinea(raw) {
  if (!raw || typeof raw !== "object" || !LINEA_ID.test(raw.id || "")) return null;
  const how = raw.how && typeof raw.how === "object" ? raw.how : {};
  return {
    id: raw.id,
    who: /^P\d{1,2}$/.test(raw.who || "") ? raw.who : "",
    text: shortText(raw.text, 600),
    how: {
      emocion: Object.hasOwn(EMOCIONES, how.emocion) ? how.emocion : "",
      volumen: Object.hasOwn(VOLUMENES, how.volumen) ? how.volumen : "normal",
      ritmo: Object.hasOwn(RITMOS, how.ritmo) ? how.ritmo : "normal",
      pausa: shortText(how.pausa, 60),
      fuerza: shortText(how.fuerza, 60),
    },
    nota: shortText(raw.nota, 300),
    eleven: shortText(raw.eleven, 800),
  };
}

/** Las líneas de todos los cortes, tal como vienen guardadas en audio.lines ({ "3": [ … ] }). */
export function leerLineas(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, list] of Object.entries(raw).slice(0, 400)) {
    if (!/^\d{1,3}$/.test(key) || !Array.isArray(list)) continue;
    const ids = new Set();
    const lineas = list.slice(0, MAX_LINEAS).map(limpiarLinea).filter((l) => l && !ids.has(l.id) && ids.add(l.id));
    out[key] = lineas;
  }
  return out;
}

const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Busca una palabra o frase dentro del texto, sin importar mayúsculas ni tildes. Devuelve [inicio, fin] o null. */
function buscar(texto, palabra) {
  const buscada = plain(palabra);
  if (!buscada) return null;
  const sinTildes = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  // Normalizar conserva el largo de cada letra solo si se hace letra por letra.
  const base = [...texto].map((ch) => sinTildes(ch).toLowerCase() || ch).join("");
  const objetivo = sinTildes(buscada).toLowerCase();
  const m = new RegExp("(^|[^\\p{L}\\p{N}])(" + escapar(objetivo) + ")(?=$|[^\\p{L}\\p{N}])", "u").exec(base);
  if (!m) return null;
  const inicio = m.index + m[1].length;
  return [inicio, inicio + objetivo.length];
}

/** Indicación para leer la línea: «Con nervios, voz baja. Pausa antes de «solos». Fuerza en «solos».» */
export function indicacionLectura(linea) {
  const how = linea.how || {};
  const partes = [];
  const primera = [EMOCIONES[how.emocion]?.es, how.volumen !== "normal" ? VOLUMENES[how.volumen]?.es : "", how.ritmo !== "normal" ? RITMOS[how.ritmo]?.es : ""].filter(Boolean);
  if (primera.length) partes.push(primera.map((p, i) => (i ? p.charAt(0).toLowerCase() + p.slice(1) : p)).join(", ") + ".");
  if (plain(how.pausa)) partes.push("Pausa antes de «" + plain(how.pausa) + "».");
  if (plain(how.fuerza)) partes.push("Fuerza en «" + plain(how.fuerza) + "».");
  if (plain(linea.nota)) { const n = plain(linea.nota); partes.push((n.charAt(0).toUpperCase() + n.slice(1)).replace(/([^.!?])$/, "$1.")); }
  return partes.join(" ");
}

/** Texto automático para ElevenLabs a partir del «cómo». */
export function textoElevenAuto(linea) {
  const how = linea.how || {};
  let texto = plain(linea.text);
  if (!texto) return "";
  const fuerza = buscar(texto, how.fuerza);
  if (fuerza) texto = texto.slice(0, fuerza[0]) + texto.slice(fuerza[0], fuerza[1]).toUpperCase() + texto.slice(fuerza[1]);
  const pausa = buscar(texto, how.pausa);
  if (pausa && pausa[0] > 0) {
    const antes = texto.slice(0, pausa[0]).replace(/[\s,]+$/, "");
    texto = antes + "… " + texto.slice(pausa[0]);
  }
  const tags = [EMOCIONES[how.emocion]?.tag, VOLUMENES[how.volumen]?.tag].filter(Boolean).map((t) => "[" + t + "]");
  return [...tags, texto].join(" ");
}

/** Lo que se manda a ElevenLabs: lo editado a mano o, si está vacío, lo automático. */
export const textoEleven = (linea) => plain(linea.eleven) || textoElevenAuto(linea);

/** Quita las [etiquetas] para modelos que no las entienden. */
export const sinEtiquetas = (texto) => plain(String(texto || "").replace(/\[[^\]]{1,40}\]\s*/g, ""));

/** Velocidad para ElevenLabs según el ritmo. */
export const velocidad = (linea) => RITMOS[linea.how?.ritmo]?.speed || 1;

/** Segundos aproximados que toma decir la línea a su ritmo. */
export function segundosEstimados(linea, lang = "es") {
  const palabras = (plain(linea.text).match(/[\p{L}\p{N}]+/gu) || []).length;
  if (!palabras) return 0;
  const pps = (PALABRAS_POR_SEGUNDO[lang] || 2.5) * (RITMOS[linea.how?.ritmo]?.factor || 1);
  const pausa = plain(linea.how?.pausa) ? PAUSA : 0;
  return Math.round((palabras / pps + pausa) * 10) / 10;
}

/**
 * Huecos de las líneas dentro del corte, en orden y seguidas, con un respiro entre una y otra.
 * Cada línea dura lo que mide su audio si ya existe; si no, lo estimado.
 * @param {{ start: number, end: number }} corte
 * @param {object[]} lineas
 * @param {(linea: object) => number} duracion segundos reales (0 si todavía no hay audio)
 */
export function huecos(corte, lineas, duracion = () => 0, lang = "es") {
  let t = corte.start + (lineas.length ? 0.1 : 0);
  const lista = lineas.map((linea) => {
    const real = duracion(linea) || 0;
    const largo = real || segundosEstimados(linea, lang);
    const desde = Math.round(t * 10) / 10;
    t += largo + RESPIRO;
    return { id: linea.id, desde, hasta: Math.round((desde + largo) * 10) / 10, largo, medido: Boolean(real) };
  });
  const fin = lista.length ? lista.at(-1).hasta : corte.start;
  const sobra = Math.round((fin - corte.end) * 10) / 10;
  return { lineas: lista, fin, pasa: sobra > 0.05 ? sobra : 0 };
}

/**
 * Convierte el texto «Diálogo» de un corte en líneas: «Mara: ¿Escuchaste eso?» una por renglón (o separadas por « / »).
 * Si un renglón no nombra a nadie, lo dice el primer personaje del corte.
 * @param {string} texto
 * @param {{ id: string, name: string }[]} personajes los del proyecto
 * @param {string[]} delCorte ids de los personajes del corte, en orden
 */
export function lineasDesdeTexto(texto, personajes, delCorte = []) {
  const renglones = String(texto || "").split(/\n+|\s+\/\s+/).map(plain).filter(Boolean).slice(0, MAX_LINEAS);
  const lineas = [];
  for (const renglon of renglones) {
    const m = /^([^:—–-]{1,40}?)\s*[:—–-]\s+(.+)$/.exec(renglon);
    let who = "";
    let text = renglon;
    if (m) {
      const nombre = nameKey(m[1]);
      const p = personajes.find((x) => nameKey(x.name) === nombre) || personajes.find((x) => nameKey(x.name).split(" ")[0] === nombre);
      if (p) { who = p.id; text = m[2]; }
    }
    text = plain(text).replace(/^[«"“](.*)[»"”]([.!?…]*)$/u, "$1$2").replace(/^[«"“]|[»"”]$/g, "");
    if (!text) continue;
    const linea = lineaNueva("l" + (lineas.length + 1), who || delCorte[0] || "");
    linea.text = text.slice(0, 600);
    lineas.push(linea);
  }
  return lineas;
}

/** Diálogo del corte con formato para pegarlo en ElevenLabs (Studio o diálogo): «Mara: [whispers] ¿Escuchaste eso?» */
export function guionEleven(lineas, nombreDe) {
  return lineas.filter((l) => plain(l.text)).map((l) => (nombreDe(l.who) || "Sin personaje") + ": " + textoEleven(l)).join("\n");
}

/** Guion para leer: personaje, indicación y texto. */
export function guionLectura(lineas, nombreDe) {
  return lineas.filter((l) => plain(l.text)).map((l) => {
    const ind = indicacionLectura(l);
    return (nombreDe(l.who) || "Sin personaje") + (ind ? " (" + ind + ")" : "") + ": " + plain(l.text);
  }).join("\n");
}

/** Clave del audio de una línea en audio.clips. */
export const claveLinea = (indice, id) => "line:" + indice + ":" + id;

/** Nombre del archivo de la línea: corte-03-linea-2-mara.mp3 */
export function archivoLinea(indice, posicion, nombre, ext = "mp3") {
  const limpio = plain(nombre).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
  return "corte-" + pad2(indice) + "-linea-" + posicion + (limpio ? "-" + limpio : "") + "." + ext;
}

/** Iniciales para el avatar del personaje. */
export function iniciales(nombre) {
  const partes = plain(nombre).split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  return (partes.length === 1 ? partes[0].slice(0, 2) : partes[0][0] + partes[1][0]).toUpperCase();
}

/**
 * Dónde empieza y termina la voz dentro de un tramo grabado (para medir y recortar la toma de una línea).
 * Mide el volumen en ventanas de 20 ms; la voz es lo que supera el 12 % del máximo (y un mínimo fijo).
 * @param {Float32Array} muestras canal mono
 * @param {number} tasa muestras por segundo
 * @param {number} desde segundos
 * @param {number} hasta segundos
 * @returns {[number, number] | null} segundos [inicio, fin] o null si no hay voz
 */
export function bordesDeVoz(muestras, tasa, desde, hasta) {
  const paso = Math.max(1, Math.round(tasa * 0.02));
  const a = Math.max(0, Math.floor(desde * tasa));
  const b = Math.min(muestras.length, Math.ceil(hasta * tasa));
  const niveles = [];
  for (let i = a; i < b; i += paso) {
    let suma = 0;
    const fin = Math.min(b, i + paso);
    for (let j = i; j < fin; j++) suma += muestras[j] * muestras[j];
    niveles.push(Math.sqrt(suma / Math.max(1, fin - i)));
  }
  const maximo = Math.max(0, ...niveles);
  const umbral = Math.max(0.008, maximo * 0.12);
  if (maximo < 0.01) return null;
  const primero = niveles.findIndex((n) => n >= umbral);
  const ultimo = niveles.findLastIndex((n) => n >= umbral);
  const s = (k) => (a + k * paso) / tasa;
  return [Math.max(desde, s(primero) - 0.06), Math.min(hasta, s(ultimo + 1) + 0.1)];
}

/** Hasta qué palabra va la lectura: las palabras se encienden parejas dentro del hueco. */
export function palabrasEncendidas(total, transcurrido, largo) {
  if (total <= 0 || largo <= 0) return 0;
  return Math.max(0, Math.min(total, Math.floor((transcurrido / largo) * total + 0.35)));
}

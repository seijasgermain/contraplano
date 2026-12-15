// Exportar el video final (pantalla Final): medidas, audio WAV, subtítulos SRT y línea de tiempo XML.
// Funciones puras, sin navegador: las usan el reproductor (que arma el video) y las pruebas unitarias.

/** Calidades que se ofrecen: el lado corto del video, en píxeles. */
export const CALIDADES = { 720: "720p", 1080: "1080p" };
export const FPS = 30;

/**
 * Ancho y alto del video en el formato del proyecto, con el lado corto en la calidad pedida (siempre pares).
 * @param {[number, number]} formato p. ej. [16, 9] o [9, 16]
 * @param {number} calidad 720 o 1080
 */
export function medidas(formato, calidad = 1080) {
  const [a, b] = formato.map(Number);
  const q = CALIDADES[calidad] ? calidad : 1080;
  const par = (n) => Math.max(2, Math.round(n / 2) * 2);
  if (!(a > 0) || !(b > 0)) return { ancho: par(q * 16 / 9), alto: q };
  return a >= b ? { ancho: par(q * a / b), alto: q } : { ancho: q, alto: par(q * b / a) };
}

/**
 * Qué segundo del archivo se ve en el segundo t del video, para un corte con video.
 * Se respeta la parte elegida (off) y, si el video es más corto que el corte, queda su último cuadro.
 * @param {{ start: number }} corte
 * @param {number} off segundo del archivo en que empieza el corte
 * @param {number} dur duración real del archivo (0 o NaN si no se sabe)
 * @param {number} t segundo del video final
 */
export function segundoDelArchivo(corte, off, dur, t) {
  const s = Math.max(0, off + (t - corte.start));
  return Number.isFinite(dur) && dur > 0 ? Math.min(s, Math.max(0, dur - 0.04)) : s;
}

/**
 * Segundos de cada cuadro de un tramo [desde, hasta) del video final.
 * @returns {number[]} índices de cuadro
 */
export function cuadrosDe(desde, hasta, fps = FPS) {
  const out = [];
  for (let i = Math.ceil(desde * fps - 1e-6); i < Math.round(hasta * fps); i++) out.push(i);
  return out;
}

/**
 * Audio en WAV PCM de 16 bits.
 * @param {{ numberOfChannels: number, sampleRate: number, length: number, getChannelData: (c: number) => Float32Array }} buffer
 * @returns {Uint8Array}
 */
export function wav(buffer) {
  const canales = buffer.numberOfChannels, n = buffer.length, tasa = buffer.sampleRate;
  const bytes = n * canales * 2, out = new Uint8Array(44 + bytes), v = new DataView(out.buffer);
  const texto = (o, s) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  texto(0, "RIFF"); v.setUint32(4, 36 + bytes, true); texto(8, "WAVE");
  texto(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, canales, true);
  v.setUint32(24, tasa, true); v.setUint32(28, tasa * canales * 2, true); v.setUint16(32, canales * 2, true); v.setUint16(34, 16, true);
  texto(36, "data"); v.setUint32(40, bytes, true);
  const datos = Array.from({ length: canales }, (_, c) => buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < canales; c++) {
    const s = Math.max(-1, Math.min(1, datos[c][i] || 0));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2;
  }
  return out;
}

/** 83.25 → «00:01:23,250». */
export function tiempoSrt(s) {
  const ms = Math.max(0, Math.round(s * 1000));
  const p = (n, k = 2) => String(n).padStart(k, "0");
  return p(Math.floor(ms / 3600000)) + ":" + p(Math.floor(ms / 60000) % 60) + ":" + p(Math.floor(ms / 1000) % 60) + "," + p(ms % 1000, 3);
}

/**
 * Subtítulos SRT, en orden y sin solaparse (si uno pisa al siguiente, se corta donde empieza el otro).
 * @param {{ desde: number, hasta: number, texto: string, quien?: string }[]} items
 */
export function srt(items) {
  const lista = items.filter(x => String(x.texto || "").trim() && x.hasta > x.desde).sort((a, b) => a.desde - b.desde);
  return lista.map((x, i) => {
    const fin = Math.min(x.hasta, lista[i + 1]?.desde ?? Infinity);
    const texto = String(x.texto).replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
    return (i + 1) + "\n" + tiempoSrt(x.desde) + " --> " + tiempoSrt(Math.max(x.desde + 0.1, fin)) + "\n" + (x.quien ? x.quien + ": " : "") + texto + "\n";
  }).join("\n");
}

/** Palabras por segundo para estimar cuánto dura un texto que aún no tiene audio. */
const PPS = { es: 2.5, en: 2.7 };
export const segundosEstimados = (texto, idioma = "es") => Math.max(1, (String(texto || "").match(/[\p{L}\p{N}]+/gu) || []).length / (PPS[idioma] || 2.5));

const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Línea de tiempo en XML de Final Cut Pro 7 (xmeml v5), que abren DaVinci Resolve y Premiere Pro.
 * Los archivos van por nombre: al abrirla, se apunta a la carpeta del proyecto para enlazarlos.
 * @param {{
 *   titulo: string, fps?: number, ancho: number, alto: number, duracion: number,
 *   video: { nombre: string, desde: number, hasta: number, entrada?: number, imagen?: boolean }[],
 *   audio: { pista: string, nombre: string, desde: number, hasta: number, entrada?: number, volumen?: number }[],
 * }} t
 */
export function lineaDeTiempoXml(t) {
  const fps = t.fps || FPS, f = (s) => Math.round(s * fps);
  const rate = "<rate><timebase>" + fps + "</timebase><ntsc>FALSE</ntsc></rate>";
  const archivos = new Map();
  let n = 0;
  const archivo = (nombre, tipo) => {
    if (archivos.has(nombre)) return '<file id="' + archivos.get(nombre) + '"/>';
    const id = "archivo-" + (archivos.size + 1);
    archivos.set(nombre, id);
    return '<file id="' + id + '"><name>' + xml(nombre) + "</name><pathurl>" + xml(encodeURI(nombre)) + "</pathurl>" + rate +
      "<media>" + (tipo === "video" ? "<video/>" : "<audio/>") + "</media></file>";
  };
  const clip = (c, tipo) => {
    const ini = f(c.desde), fin = Math.max(ini + 1, f(c.hasta)), entrada = f(c.entrada || 0);
    const nivel = tipo === "audio" && Number.isFinite(c.volumen) && c.volumen !== 1 ?
      '<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid><effecttype>audiolevels</effecttype><mediatype>audio</mediatype><parameter><parameterid>level</parameterid><name>Level</name><value>' + Math.max(0, c.volumen).toFixed(3) + "</value></parameter></effect></filter>" : "";
    return '<clipitem id="clip-' + (++n) + '"><name>' + xml(c.nombre) + "</name>" + rate + "<start>" + ini + "</start><end>" + fin + "</end><in>" + entrada + "</in><out>" + (entrada + fin - ini) + "</out>" +
      archivo(c.nombre, tipo) + nivel + "</clipitem>";
  };
  const pistas = [...new Set(t.audio.map(a => a.pista))];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5"><sequence id="secuencia"><name>' + xml(t.titulo) + "</name><duration>" + f(t.duracion) + "</duration>" + rate +
    "<media><video><format><samplecharacteristics>" + rate + "<width>" + t.ancho + "</width><height>" + t.alto + "</height></samplecharacteristics></format><track>" +
    t.video.map(c => clip(c, "video")).join("") + "</track></video><audio>" +
    pistas.map(p => "<track>" + t.audio.filter(a => a.pista === p).map(c => clip(c, "audio")).join("") + "</track>").join("") +
    "</audio></media></sequence></xmeml>\n";
}

/** Nombre de archivo a partir del nombre del proyecto: «Antes de que amanezca» → «antes-de-que-amanezca». */
export function nombreBase(titulo) {
  const s = String(titulo || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "");
  return s || "video";
}

/**
 * Qué cambió desde la última exportación, comparando la firma de cada corte y la del audio.
 * @param {{ cortes: Record<string, string>, audio: string } | null | undefined} antes
 * @param {{ cortes: Record<string, string>, audio: string }} ahora
 * @returns {{ cortes: number[], audio: boolean }}
 */
export function cambiosDesde(antes, ahora) {
  if (!antes?.cortes) return { cortes: [], audio: false };
  const ids = new Set([...Object.keys(antes.cortes), ...Object.keys(ahora.cortes)]);
  const cortes = [...ids].filter(i => antes.cortes[i] !== ahora.cortes[i]).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  return { cortes, audio: antes.audio !== ahora.audio };
}

/** «Cambió el corte 5», «Cambiaron los cortes 3 y 7», «Cambió el audio»… o "" si nada. */
export function textoCambios(c) {
  const lista = (ns) => ns.length === 1 ? String(ns[0]) : ns.slice(0, -1).join(", ") + " y " + ns[ns.length - 1];
  const partes = [];
  if (c.cortes.length === 1) partes.push("el corte " + c.cortes[0]);
  else if (c.cortes.length) partes.push("los cortes " + lista(c.cortes.length > 6 ? [...c.cortes.slice(0, 5), "otros"] : c.cortes));
  if (c.audio) partes.push("el audio");
  if (!partes.length) return "";
  const plural = c.cortes.length > 1 || partes.length > 1;
  return (plural ? "Cambiaron " : "Cambió ") + partes.join(" y ") + " desde la exportación";
}

/** «Faltan los cortes 3 y 7» / «Falta el corte 3». */
export function textoFaltan(ns) {
  if (!ns.length) return "";
  if (ns.length === 1) return "Falta el corte " + ns[0];
  const muestra = ns.length > 6 ? [...ns.slice(0, 5), "otros " + (ns.length - 5)] : ns;
  return "Faltan los cortes " + muestra.slice(0, -1).join(", ") + " y " + muestra[muestra.length - 1];
}

/** Lo que se eligió exportar por defecto: solo el video, en 1080p. */
export const OPCIONES_EXPORTAR = () => ({ calidad: 1080, video: true, wav: false, pistas: false, srt: false, xml: false });

/**
 * Lee lo guardado de la pantalla Final (opciones y última exportación) sin confiar en ello.
 * @returns {{ opciones: ReturnType<typeof OPCIONES_EXPORTAR>, ultima: null | { at: string, archivos: { nombre: string, tamano: number, drive: string }[], firma: { cortes: Record<string,string>, audio: string }, donde: string } }}
 */
export function restaurarFinal(raw) {
  const opciones = OPCIONES_EXPORTAR();
  const o = raw?.opciones || {};
  if (CALIDADES[o.calidad]) opciones.calidad = Number(o.calidad);
  for (const k of ["video", "wav", "pistas", "srt", "xml"]) if (typeof o[k] === "boolean") opciones[k] = o[k];
  let ultima = null;
  const u = raw?.ultima;
  if (u && typeof u.at === "string" && Array.isArray(u.archivos) && u.firma && typeof u.firma === "object") {
    const cortes = {};
    for (const [k, v] of Object.entries(u.firma.cortes || {})) if (/^\d{1,3}$/.test(k) && typeof v === "string") cortes[k] = v.slice(0, 40);
    ultima = {
      at: u.at.slice(0, 40),
      archivos: u.archivos.slice(0, 12).filter(a => a && typeof a.nombre === "string").map(a => ({
        nombre: a.nombre.slice(0, 200), tamano: Number.isFinite(a.tamano) ? a.tamano : 0, drive: typeof a.drive === "string" ? a.drive.slice(0, 120) : "",
      })),
      firma: { cortes, audio: typeof u.firma.audio === "string" ? u.firma.audio.slice(0, 40) : "" },
      donde: typeof u.donde === "string" ? u.donde.slice(0, 300) : "",
    };
  }
  return { opciones, ultima };
}

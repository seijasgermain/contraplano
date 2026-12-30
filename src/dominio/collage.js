// Collages de referencias (diseño aprobado por Belkis el 29-dic-2026): una sola imagen con varias vistas de un personaje,
// de un escenario o de los vestuarios del video. La app la recorta y cada vista entra a la ficha como una foto normal:
// a un corte nunca se le manda el collage entero. Sin DOM: se prueba en tests/unitarias/collage.test.js.
import { WAVE_IMAGE_MODELS } from "../../compartido/modelos-wavespeed.js";
import { LOCATION_ONLY_DESCRIBED, SHEET_STYLES, locationEra, sheetRealistic, sheetScale, sheetStyleText } from "./fichas.js";
import { plain } from "./texto.js";

export const COLLAGE_ASPECT = "16:9";
/** Looks por collage: con más, cada uno sale con menos detalle y se crea otro collage. */
export const MAX_LOOKS_COLLAGE = 5;
/** Desde cuántas fotos conviene el collage en 4K frente a crearlas sueltas en 2K. */
export const MIN_FOTOS_COLLAGE = 3;

/** Vistas y líneas de corte (de 0 a 1) de cada tipo de collage. Las vistas van por filas, de izquierda a derecha. */
export const PLANTILLAS = {
  character: { x: [0.42, 0.613, 0.806], y: [], res: "4k", vistas: ["face", "body", "angle-profile", "angle-back"] },
  location: { x: [0.5], y: [0.5], res: "2k", vistas: ["view", "reverse", "detail", "aerial"] },
};

/** Plantilla para n looks en columnas iguales. */
export const plantillaLooks = (n) => ({ x: Array.from({ length: Math.max(0, n - 1) }, (_, i) => (i + 1) / n), y: [], res: "4k" });

/** Rectángulos (0–1) que dejan las líneas, por filas. margen: lo que se recorta por dentro para quitar la separación. */
export function recuadros({ x, y }, margen = 0) {
  const tramos = (lineas) => [0, ...lineas, 1].slice(0, -1).map((desde, i) => [desde, [...lineas, 1][i]]);
  return tramos(y).flatMap(([y0, y1]) => tramos(x).map(([x0, x1]) => ({
    x: x0 + (x0 > 0 ? margen : 0), y: y0 + (y0 > 0 ? margen : 0),
    w: x1 - x0 - (x0 > 0 ? margen : 0) - (x1 < 1 ? margen : 0), h: y1 - y0 - (y0 > 0 ? margen : 0) - (y1 < 1 ? margen : 0),
  })));
}

/** Mueve una línea sin cruzar a sus vecinas ni dejar una vista demasiado angosta. */
export function moverLinea(lineas, i, valor, minimo = 0.05) {
  const desde = (i ? lineas[i - 1] : 0) + minimo;
  const hasta = (i < lineas.length - 1 ? lineas[i + 1] : 1) - minimo;
  return lineas.map((v, j) => (j === i ? Math.min(hasta, Math.max(desde, valor)) : v));
}

// ¿Una columna (o fila) es fondo liso o separación? Si cruza una figura hay saltos de color en su borde, aunque la
// prenda sea lisa por dentro. Una sombra suave o el degradado del fondo cambian poco a poco y no cuentan.
const SALTO = 9;
const RANGO = 80;
function esLisa(px, ancho, alto, i, vertical) {
  const largo = vertical ? alto : ancho;
  let saltos = 0, min = 255, max = 0;
  for (let j = 0; j < largo; j++) {
    const a = 4 * (vertical ? j * ancho + i : i * ancho + j);
    const luz = (px[a] + px[a + 1] + px[a + 2]) / 3;
    min = Math.min(min, luz);
    max = Math.max(max, luz);
    if (!j) continue;
    const b = a - 4 * (vertical ? ancho : 1);
    if (Math.max(Math.abs(px[a] - px[b]), Math.abs(px[a + 1] - px[b + 1]), Math.abs(px[a + 2] - px[b + 2])) > SALTO) saltos++;
  }
  return saltos <= 1 && max - min <= RANGO;
}

/**
 * Busca cerca de cada línea de la plantilla la franja lisa que separa las vistas (el modelo no siempre respeta la medida).
 * Si no la hay, deja la línea donde estaba y la marca dudosa: una figura puede cruzarla y hay que revisarla.
 * @param {{ data: ArrayLike<number>, width: number, height: number }} img imagen reducida (RGBA)
 */
export function ajustarLineas(img, plantilla, radio = 0.07) {
  const eje = (lineas, vertical) => {
    const total = vertical ? img.width : img.height;
    const dudosas = [];
    const out = lineas.map((v, n) => {
      const centro = Math.round(v * total);
      const r = Math.round(radio * total);
      const lisas = new Set();
      for (let i = Math.max(1, centro - r); i <= Math.min(total - 2, centro + r); i++) if (esLisa(img.data, img.width, img.height, i, vertical)) lisas.add(i);
      if (!lisas.size) { dudosas.push(n); return v; }
      // La franja lisa más cercana a la plantilla: se corta por su mitad.
      const liso = (i) => lisas.has(i);
      const cerca = [...lisas].sort((x, y) => Math.abs(x - centro) - Math.abs(y - centro))[0];
      let a = cerca, b = cerca;
      while (liso(a - 1)) a--;
      while (liso(b + 1)) b++;
      return (a + b + 1) / 2 / total;
    });
    // Si dos líneas se juntaron, se vuelve a la plantilla.
    return out.some((v, i) => i && v - out[i - 1] < 0.05) ? { lineas, dudosas: lineas.map((_, i) => i) } : { lineas: out, dudosas };
  };
  const x = eje(plantilla.x, true);
  const y = eje(plantilla.y, false);
  return { x: x.lineas, y: y.lineas, dudosas: { x: x.dudosas, y: y.dudosas } };
}

// ---------- Prompts ----------
const estilo = (gen) => "Style: " + (sheetStyleText(gen) || SHEET_STYLES.photo.prompt);
const punto = (texto) => plain(texto).replace(/[.\s]+$/, "");
const SIN_TEXTO = "No text, no letters, no numbers, no labels, no borders, no watermark.";

/** Collage de un personaje: cara grande y cuerpo de frente, de perfil y de espalda. conCara: la foto de la cara va adjunta. */
export function promptPersonaje(adapter, gen, { conCara = false } = {}) {
  const look = adapter.looks()[0];
  const descripcion = punto(adapter.description());
  return [
    "Character reference sheet of one single character, to be cut into four separate reference photos.",
    conCara ? "The reference image shows the character's face. Every view shows exactly this same character." : "",
    conCara ? (sheetRealistic(gen) ? "Keep the identical face, facial structure, eyes, nose, mouth, skin tone, age, hair color, hairstyle and any distinctive marks. Do not beautify, de-age or change ethnicity." :
      "Keep the same recognizable identity in this style: face shape, eye color, skin tone, hair color and hairstyle, age and distinctive marks.") : "",
    descripcion ? "Character: " + descripcion + "." : "",
    sheetScale(adapter, { role: "body" }),
    plain(look?.wardrobe) ? "Outfit, identical in every view: " + punto(look.wardrobe) + "." : "The same outfit in every view" + (conCara ? ", as in the reference image." : "."),
    estilo(gen),
    "Layout: one wide 16:9 image with exactly four views side by side in a single row, from left to right:",
    "1. Left 42% of the width: large head-and-shoulders portrait, looking straight at the camera, neutral relaxed expression, mouth closed, the whole head and hair visible.",
    "2. Next 19%: full body from the front, standing naturally with the arms close to the body, visible from head to feet.",
    "3. Next 19%: full body in strict side profile (90 degrees), from head to feet.",
    "4. Last 19%: full body from directly behind, from head to feet, face not visible.",
    "The three full-body figures have the same height and stand on the same level. Leave a clear empty strip of background between views: nothing touches or crosses from one view to the next.",
    "The same person, hair, outfit and body proportions in the four views. One continuous plain light-gray seamless background, soft even light, sharp focus. No other people. " + SIN_TEXTO,
  ].filter(Boolean).join("\n");
}

/** Collage de un lugar en cuatro cuadros iguales. conVista: la vista general va adjunta. */
export function promptEscenario(adapter, gen, { conVista = false, era = "" } = {}) {
  const descripcion = punto(adapter.description());
  return [
    "Location reference sheet of one single place, to be cut into four separate reference photos.",
    conVista ? "The reference image shows the place. Every view shows exactly this same place: keep the same architecture, layout, materials, colors, furniture, landmarks, vegetation and time of day." : "",
    descripcion ? "Location: " + descripcion + "." : "",
    sheetScale(adapter), locationEra(era), estilo(gen),
    "Layout: one 16:9 image divided into a grid of exactly 2 × 2 equal rectangular photos, separated by a thin straight pure white gap:",
    "1. Top left: wide establishing shot that shows the whole place.",
    "2. Top right: the same place seen from a different camera position, only with what the description names.",
    "3. Bottom left: closer view of a characteristic corner or detail of the same place.",
    "4. Bottom right: aerial drone view from above of the same place, showing its layout.",
    "The four photos show the same place at the same moment: same architecture, materials, colors, weather and light.",
    LOCATION_ONLY_DESCRIBED + (conVista ? " Keep what the reference image already shows." : ""),
    "Clear, well-lit views. No people. " + SIN_TEXTO,
  ].filter(Boolean).join("\n");
}

/**
 * Collage de vestuarios: cada look en un maniquí sin cabeza, en columnas iguales.
 * @param {Array<{ ropa: string, medidas?: string, imagen?: number }>} looks imagen: número de la foto adjunta de ese look
 */
export function promptVestuarios(looks, gen) {
  const n = looks.length;
  return [
    "Wardrobe reference sheet: " + n + (n === 1 ? " complete outfit" : " different complete outfits") + ", to be cut into separate reference photos.",
    estilo(gen),
    "Layout: one wide 16:9 image with exactly " + n + " equal vertical " + (n === 1 ? "column" : "columns") + " in a single row, one outfit per column, from left to right:",
    ...looks.map((look, i) => (i + 1) + ". " + (plain(look.ropa) ? punto(look.ropa) : "The outfit of reference image " + look.imagen) + "." +
      (look.imagen && plain(look.ropa) ? " Exactly the clothes worn in reference image " + look.imagen + ", with the same garment type, cut, length, color and fabric." : "") +
      (look.imagen ? " Take only the clothes from that image: ignore its person, background and pose." : "") +
      (plain(look.medidas) ? " Sized for a height of " + punto(look.medidas) + "." : "")),
    "Each outfit is worn by a plain matte mid-gray headless mannequin seen from the front, shown whole from the neck to the shoes. No head, no face, no hair, no real skin.",
    "Do not mix garments, colors or accessories between columns, and do not add items that are not named" + (looks.some((look) => look.imagen) ? " or shown" : "") + ".",
    "Leave a clear empty strip of background between columns: nothing touches or crosses from one column to the next. One continuous plain light-gray seamless background, soft even light, sharp focus, true colors. No people. " + SIN_TEXTO,
  ].join("\n");
}

// ---------- Costo ----------
const refsDe = (m, n) => (m.refPath ? Math.max(0, n - (m.refFree || 0)) * (m.refEach || 0) : 0);

/** Calidad de un collage en un modelo: la de la plantilla si la tiene; si no, la mayor que ofrece. */
export function calidadCollage(modelo, pedida) {
  const precios = WAVE_IMAGE_MODELS[modelo].prices;
  return Object.hasOwn(precios, pedida) ? pedida : Object.keys(precios).at(-1);
}

export function costoCollage(modelo, res, adjuntas = 0) {
  const m = WAVE_IMAGE_MODELS[modelo];
  return m.prices[res] + refsDe(m, adjuntas);
}

/** Lo que costarían las mismas vistas como fotos sueltas (la primera sin foto adjunta si parte de la descripción). */
export function costoSueltas(modelo, fotos, desdeTexto = false) {
  const m = WAVE_IMAGE_MODELS[modelo];
  return fotos * m.prices[m.resolution] + Math.max(0, fotos - (desdeTexto ? 1 : 0)) * refsDe(m, 1);
}

/**
 * Referencias que pide un video, para el presupuesto.
 * @param {{ personajes: number[], lugares: number }} f looks que usa cada personaje, y cuántos lugares
 */
export function costoReferencias({ personajes, lugares }) {
  const m = "nano-banana";
  const suma = (a, b) => a + b;
  // El collage de cada personaje ya trae su primer look; el resto va al collage de vestuarios (o suelto, si son uno o dos).
  const extra = personajes.map((n) => Math.max(0, n - 1)).reduce(suma, 0);
  const llenos = Math.floor(extra / MAX_LOOKS_COLLAGE);
  const resto = extra % MAX_LOOKS_COLLAGE;
  const otro = resto >= MIN_FOTOS_COLLAGE ? 1 : 0;
  const solos = otro ? 0 : resto;
  const collages = personajes.length + lugares + llenos + otro;
  const conCollage = (personajes.length + llenos + otro) * costoCollage(m, "4k") + lugares * costoCollage(m, "2k") + costoSueltas(m, solos);
  // Sueltas, solo lo necesario: cara y cuerpo de cada look, y la vista general de cada lugar.
  const fotos = personajes.map((n) => 1 + Math.max(1, n)).reduce(suma, 0) + lugares;
  const sueltas = personajes.map((n) => costoSueltas(m, 1 + Math.max(1, n), true)).reduce(suma, 0) + lugares * costoSueltas(m, 1, true);
  return { collages, solos, conCollage, fotos, sueltas };
}

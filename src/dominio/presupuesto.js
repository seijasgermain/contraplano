// Presupuesto de IA del video (diseño aprobado por Belkis el 15-dic-2026, lienzo «Presupuesto de IA por video»).
// Sale de la propuesta ya hecha: cortes con sus segundos exactos, cuáles llevan lipsync, el texto del diálogo,
// y la narración y la música elegidas. No pide datos nuevos. Calcula la base (todo sale a la primera) y el total
// con margen de error (cada fallo paga otra generación entera), por tarea y por proveedor.
// Informa y avisa, nunca bloquea. Funciones puras: se prueban en tests/unitarias/presupuesto.test.js.

import { SAND_BATCH, WAVE_IMAGE_MODELS, WAVE_LIPSYNC_MODELS, WAVE_TALK_MODELS, WAVE_VIDEO_MODELS } from "../../compartido/modelos-wavespeed.js";
import { AI_PRICES, AI_PRICES_2027, aiPrice } from "../../compartido/precios.js";
import { costoReferencias } from "./collage.js";
import { ELEVEN_MODELS, SONIDO_PRECIOS } from "./modelos.js";
import { MIO, restaurarPropio } from "./por-mi-cuenta.js";
import { agruparEnTomas } from "./tomas-largas.js";

/** Lipsync: la boca la hace MAGI-2 dentro de la toma (sin lipsync aparte). Solo con tomas largas de MAGI-2. */
export const BOCA_MAGI = "magi-boca";
/** Modelo de respaldo si la boca de MAGI-2 no coincide en una toma. */
const RESPALDO_BOCA = "sync3";

/** Fallos que se pagan de más por cada pieza (pedido de Belkis: 2 por imagen, 1 por video, 1 por lipsync). */
export const MARGEN_INICIAL = Object.freeze({ referencias: 1, imagen: 2, video: 1, lipsync: 1, voces: 1, sonido: 1 });
export const MARGEN_MAX = 5;
export const TAREAS = ["referencias", "imagen", "video", "lipsync", "voces", "sonido", "texto"];
export const NOMBRE_TAREA = { referencias: "Referencias", imagen: "Imágenes", video: "Video", lipsync: "Lipsync", voces: "Voces", sonido: "Efectos y música", texto: "Textos con IA" };
/** Cómo se crean las fotos de las fichas: collages (por defecto) o fotos sueltas, solo las necesarias. */
export const REFERENCIAS = ["collage", "sueltas"];
// Las tareas que ya entraban en la huella antes de «Referencias»: así un presupuesto aprobado no cambia solo.
const TAREAS_HUELLA = ["imagen", "video", "lipsync", "voces", "sonido", "texto"];
export const PROVEEDOR_DE = { referencias: "wavespeed", imagen: "wavespeed", video: "wavespeed", lipsync: "wavespeed", voces: "elevenlabs", sonido: "elevenlabs" };

// Supuestos, a la vista en la pantalla: lo que la propuesta todavía no sabe.
export const CARACTERES_POR_SEGUNDO = 15;
export const PARTE_NARRADA = { none: 0, cut: 0.4, continuous: 0.6 };
export const SEGUNDOS_EFECTO = 3;
export const TOKENS_POR_CORTE = { entrada: 3000, salida: 1500 };
// Fotos de referencia que acompañan a cada imagen si la propuesta no deja contarlas.
const REFS_POR_DEFECTO = 2;

const r2 = (n) => Math.round(n * 100) / 100;
const r4 = (n) => Math.round(n * 10000) / 10000;
const suma = (lista) => lista.reduce((a, b) => a + b, 0);
const entero = (v, min, max, def) => (Number.isInteger(v) && v >= min && v <= max ? v : def);

/** «US$ 54,23» (coma decimal, como el resto de la pantalla). */
export const dolares = (n) => "US$ " + (Number(n) || 0).toFixed(2).replace(".", ",");
/** Precio unitario sin ceros de más: «US$ 0,0576», «US$ 0,08». */
export const tarifa = (n) => "US$ " + String(r4(Number(n) || 0)).replace(".", ",");

/**
 * Lo que el presupuesto necesita de la propuesta y del proyecto.
 * @param {{ kind: string, plan: any, audio?: any }} proyecto
 * @param {{ narracion?: string, musica?: string }} [modos] modos de narración y música ya resueltos por la app
 */
export function datosDelPlan(proyecto, modos = {}) {
  const plan = proyecto.plan;
  const musical = proyecto.kind === "music";
  const nombres = (plan.cast || []).map((p) => String(p.name || "").trim().toLowerCase()).filter(Boolean);
  const cortes = plan.cuts.map((c) => {
    const reparto = String(c.cast || "").toLowerCase();
    const personas = nombres.filter((n) => reparto.includes(n)).length;
    // Grupo para las tomas largas: mismo lugar y mismas personas (según la propuesta; al armarlas cuentan también los looks).
    const lugar = String(c.location || "").trim().toLowerCase();
    const grupo = lugar || reparto.trim() ? lugar + "|" + (nombres.length ? nombres.filter((n) => reparto.includes(n)).join(",") : reparto.trim()) : "";
    return {
      n: c.index, d: Number(c.duration) || 0, lip: c.lipsync === true, grupo,
      refs: nombres.length || c.location ? personas + (c.location ? 1 : 0) : REFS_POR_DEFECTO,
      chars: musical ? 0 : String(c.dialogue || "").trim().length,
    };
  });
  // Fichas por crear: personajes con los looks que llevan en los cortes, y lugares. Las de la biblioteca ya tienen fotos.
  const listas = new Set((proyecto.refs?.items || []).filter((item) => item.lib && item.photos?.length).map((item) => String(item.name || "").trim().toLowerCase()));
  const faltan = (lista) => (lista || []).filter((x) => String(x.name || "").trim() && !listas.has(String(x.name).trim().toLowerCase()));
  const looksDe = (id) => Math.max(1, new Set(plan.cuts.flatMap((c) => (c.castIds || []).flatMap((otro, i) => (otro === id ? [String(c.castLooks?.[i] || "").trim().toLowerCase()] : []))).filter(Boolean)).size);
  const langs = proyecto.audio?.langs || {};
  return {
    fichas: { personajes: faltan(plan.cast).map((p) => looksDe(p.id)), lugares: faltan(plan.locations).length },
    musical, cortes, escenas: (plan.chapters || []).length || 1,
    duracion: Number(plan.duration) || suma(cortes.map((c) => c.d)),
    narracion: musical ? "none" : modos.narracion || "cut",
    musica: musical ? "song" : modos.musica || "continuous",
    // Idiomas narrados con ElevenLabs (los grabados no gastan).
    idiomasEleven: musical ? 0 : Object.values(langs).filter((l) => l?.mode === "eleven").length,
  };
}

const opcion = (grupo, id, res) => {
  const m = grupo[id];
  if (!m) return null;
  const r = m.prices[res] !== undefined ? res : m.resolution;
  return { id, res: r, m, precio: Number(m.prices[r]) || 0 };
};

/** Las opciones de modelo de cada tarea, para los selectores: «Kling 4.0 · 720p». */
export function opcionesDeModelos() {
  const porRes = (grupo, tipo) => Object.entries(grupo).flatMap(([id, m]) => Object.keys(m.prices).map((res) => ({
    valor: (tipo ? tipo + ":" : "") + id + "@" + res, texto: m.name.split(" · ")[0] + (res === "orig" ? "" : " · " + res.toUpperCase().replace("P", "p")),
  })));
  // «Por mi cuenta»: la tarea se hace en otra herramienta y se sube el resultado (sin IA, US$ 0).
  const propio = { valor: MIO, texto: "Por mi cuenta · US$ 0" };
  return {
    referencias: [propio, { valor: "collage", texto: "Collages · Nano Banana 2.1" }, { valor: "sueltas", texto: "Fotos sueltas · solo las necesarias" }],
    imagen: [propio, ...porRes(WAVE_IMAGE_MODELS)],
    video: [propio, ...porRes(WAVE_VIDEO_MODELS)],
    lipsync: [propio, ...porRes(WAVE_LIPSYNC_MODELS, "normal").map((o) => ({ ...o, grupo: "Sobre el video del corte" })),
      ...porRes(WAVE_TALK_MODELS, "onestep").map((o) => ({ ...o, grupo: "En un paso: imagen y audio" }))],
    voces: [...Object.entries(ELEVEN_MODELS).map(([id, m]) => ({ valor: id, texto: "ElevenLabs " + m.name.split(" · ")[0] })),
      { valor: "rec", texto: "Grabo las voces (sin costo)" }],
  };
}

/** Lee «kling@720p» o «onestep:infinitetalk@720p». */
export function leerValor(valor) {
  const [cabeza, res = ""] = String(valor || "").split("@");
  const [modo, id] = cabeza.includes(":") ? cabeza.split(":") : ["", cabeza];
  return { modo, id, res };
}

/**
 * Calcula el presupuesto.
 * @param {ReturnType<typeof datosDelPlan>} datos
 * @param {{ imagen: string, video: string, lipsync: string, voces: string, texto: { proveedor: string, modelo: string, nombre?: string } }} eleccion
 * @param {Partial<typeof MARGEN_INICIAL>} [margen]
 * @param {string} [hoy] fecha ISO para la tarifa de texto (algunas cambian el 1-ene-2027)
 */
export function calcularPresupuesto(datos, eleccion, margen = MARGEN_INICIAL, hoy = new Date().toISOString()) {
  const mg = { ...MARGEN_INICIAL, ...margen };
  const { cortes } = datos;
  const lipCortes = cortes.filter((c) => c.lip);
  const tareas = {};

  const fichas = datos.fichas || { personajes: [], lugares: 0 };
  const rf = costoReferencias(fichas);
  const nRefs = [[fichas.personajes.length, "personaje", "personajes"], [fichas.lugares, "escenario", "escenarios"]].filter(([n]) => n).map(([n, uno, varios]) => n + " " + (n === 1 ? uno : varios)).join(" y ");
  const nCollages = rf.collages + (rf.collages === 1 ? " collage" : " collages") + (rf.solos ? " + " + rf.solos + (rf.solos === 1 ? " foto de look" : " fotos de looks") : "");
  tareas.referencias = !nRefs ? { base: 0, detalle: "sin fichas por crear" }
    : eleccion.referencias === MIO ? { base: 0, detalle: nRefs + " · por tu cuenta, sin IA" }
      : eleccion.referencias === "sueltas" ? { base: rf.sueltas, detalle: nRefs + " · " + rf.fotos + " fotos, solo las necesarias · con collages " + dolares(rf.conCollage) }
        : { base: rf.conCollage, detalle: nRefs + " · " + nCollages + " · sueltas, solo las necesarias: " + dolares(rf.sueltas) };

  const im = leerValor(eleccion.imagen);
  const img = opcion(WAVE_IMAGE_MODELS, im.id, im.res) || opcion(WAVE_IMAGE_MODELS, "nano-banana", "2k");
  const porRef = (refs) => Math.max(0, refs - (img.m.refFree || 0)) * (img.m.refPath ? img.m.refEach || 0 : 0);
  const imgBase = suma(cortes.map((c) => img.precio + porRef(c.refs)));
  tareas.imagen = eleccion.imagen === MIO ? { base: 0, detalle: cortes.length + (cortes.length === 1 ? " imagen" : " imágenes") + " · por tu cuenta, sin IA" }
    : { base: imgBase, detalle: cortes.length + " imágenes × " + tarifa(cortes.length ? imgBase / cortes.length : img.precio) };

  const lp = leerValor(eleccion.lipsync);
  const lipPropio = eleccion.lipsync === MIO;
  const enUnPaso = !lipPropio && lp.modo === "onestep";
  const lip = enUnPaso ? opcion(WAVE_TALK_MODELS, lp.id, lp.res) || opcion(WAVE_TALK_MODELS, "infinitetalk", "720p")
    : opcion(WAVE_LIPSYNC_MODELS, lp.id, lp.res) || opcion(WAVE_LIPSYNC_MODELS, "sync3", "orig");

  const vd = leerValor(eleccion.video);
  const vid = opcion(WAVE_VIDEO_MODELS, vd.id, vd.res) || opcion(WAVE_VIDEO_MODELS, "kling", "720p");
  // En un paso, el corte con lipsync no se anima aparte: lo anima el mismo modelo de lipsync.
  const animados = enUnPaso ? cortes.filter((c) => !c.lip) : cortes;
  const minV = vid.m.min || 0;
  // Los modelos de video cobran segundos enteros, con su mínimo por video.
  const segVideo = (d) => Math.max(minV, Math.ceil(d - 1e-3));
  const sepSeg = suma(animados.map((c) => segVideo(c.d)));
  // Tomas largas: solo con MAGI-2 (la app las genera con ese modelo).
  const conTomas = eleccion.tomas === true && vd.id === "magi" && vid.m === WAVE_VIDEO_MODELS.magi;
  const tomas = conTomas ? agruparEnTomas(animados) : null;
  const vSeg = tomas ? suma(tomas.map((t) => t.seg)) : sepSeg;
  const cortos = animados.filter((c) => c.d < minV).length;
  const juntas = tomas ? tomas.filter((t) => t.cortes.length > 1).length : 0;
  // Sand AI por lote: las tomas de varios cortes van a US$ 0,05/s; los cortes que quedan solos siguen en WaveSpeed.
  const lote = Boolean(tomas && eleccion.lote === true);
  const segLote = lote ? suma(tomas.filter((t) => t.cortes.length > 1).map((t) => t.seg)) : 0;
  const segWave = vSeg - segLote;
  const costoV = segWave * vid.precio + segLote * SAND_BATCH.price;
  tareas.video = eleccion.video === MIO ? { base: 0, detalle: animados.length + (animados.length === 1 ? " corte" : " cortes") + " · por tu cuenta, sin IA" } : {
    base: costoV,
    detalle: !animados.length ? "ningún corte" : tomas
      ? (juntas ? animados.length + " cortes → " + tomas.length + (tomas.length === 1 ? " video" : " videos") + " · " +
        (lote ? segLote + " s × " + tarifa(SAND_BATCH.price) + " por lote" + (segWave ? " + " + segWave + " s × " + tarifa(vid.precio) : "") : vSeg + " s × " + tarifa(vid.precio)) +
        " · ahorras " + dolares(sepSeg * vid.precio - costoV)
        : vSeg + " s × " + tarifa(vid.precio) + " · ninguna toma ahorra: los cortes duran casi 4 s o más, o no comparten lugar y personas")
      : r2(vSeg) + " s × " + tarifa(vid.precio) + (cortos ? " · " + cortos + (cortos === 1 ? " corte corto se cobra " : " cortes cortos se cobran ") + minV + " s" : ""),
    ...(tomas ? { tomas: tomas.map((t) => ({ cortes: t.cortes, seg: t.seg, lip: t.lip })), separado: sepSeg } : {}),
    ...(lote && eleccion.video !== MIO ? { sand: segLote * SAND_BATCH.price } : {}),
  };

  // WaveSpeed redondea cada pedido de lipsync al segundo entero, con el mínimo del modelo.
  const segLip = (d, m) => Math.max(m.minBill || 0, Math.ceil(d - 1e-3));
  // Con tomas largas, el lipsync aparte va sobre cada toma con boca (o sobre el corte, si quedó solo).
  const piezasLip = tomas && !enUnPaso ? tomas.filter((t) => t.lip).map((t) => ({ d: t.seg, cortes: t.cortes.length })) : lipCortes.map((c) => ({ d: c.d, cortes: 1 }));
  const nTomasLip = piezasLip.filter((p) => p.cortes > 1).length;
  const lSeg = suma(piezasLip.map((p) => segLip(p.d, lip.m)));
  const boca = eleccion.lipsync === BOCA_MAGI && tomas;
  const cortesTxt = lipCortes.length + (lipCortes.length === 1 ? " corte" : " cortes");
  if (lipPropio) tareas.lipsync = { base: 0, detalle: lipCortes.length ? cortesTxt + " · por tu cuenta, sin IA" : "ningún corte con lipsync" };
  else if (!lipCortes.length) tareas.lipsync = { base: 0, detalle: "ningún corte con lipsync" };
  else if (boca) {
    // La boca la hace MAGI-2: no se paga lipsync. La reserva es rehacer cada toma con boca con el modelo de respaldo.
    const resp = WAVE_LIPSYNC_MODELS[RESPALDO_BOCA];
    const rSeg = suma(piezasLip.map((p) => segLip(p.d, resp)));
    const precio = Number(resp.prices[resp.resolution]) || 0;
    tareas.lipsync = { base: 0, reserva: rSeg * precio, detalle: cortesTxt + " · la boca la hace MAGI-2 · si alguna toma no coincide, " + resp.name + " cuesta " + dolares(rSeg * precio / Math.max(1, piezasLip.length)) + " por toma" };
  } else tareas.lipsync = { base: lSeg * lip.precio, detalle: lSeg + " s × " + tarifa(lip.precio) + " · " + cortesTxt + (nTomasLip ? " en " + nTomasLip + (nTomasLip === 1 ? " toma" : " tomas") : "") + " · cada pedido se cobra en segundos enteros" };

  const grabadas = eleccion.voces === "rec" || !ELEVEN_MODELS[eleccion.voces];
  const voz = ELEVEN_MODELS[eleccion.voces] || ELEVEN_MODELS.eleven_v4;
  const dialogo = suma(cortes.map((c) => c.chars));
  const narrados = Math.round(datos.duracion * (PARTE_NARRADA[datos.narracion] || 0) * CARACTERES_POR_SEGUNDO) * datos.idiomasEleven;
  const caracteres = grabadas ? 0 : dialogo + narrados;
  tareas.voces = {
    base: caracteres / 1000 * voz.price, caracteres,
    detalle: grabadas ? "las grabas tú" : datos.musical ? "la voz es la de la canción" :
      "diálogo " + dialogo.toLocaleString("es-PE") + " car." + (narrados ? " + narración ≈ " + narrados.toLocaleString("es-PE") : ""),
  };

  const efectos = datos.musical ? 0 : datos.escenas;
  const segMusica = datos.musica === "song" || datos.musica === "none" ? 0 : datos.duracion;
  tareas.sonido = {
    base: efectos * SEGUNDOS_EFECTO / 60 * SONIDO_PRECIOS.efectos + segMusica / 60 * SONIDO_PRECIOS.musica,
    detalle: datos.musical ? "la música es tu canción" :
      [efectos + (efectos === 1 ? " efecto" : " efectos") + " de " + SEGUNDOS_EFECTO + " s (1 por escena)", segMusica ? "música " + Math.round(segMusica / 6) / 10 + " min" : "sin música"].join(" · "),
  };

  const tx = eleccion.texto || {};
  const precioTx = aiPrice(tx.modelo, hoy);
  tareas.texto = {
    base: precioTx ? cortes.length * (TOKENS_POR_CORTE.entrada * precioTx[0] + TOKENS_POR_CORTE.salida * precioTx[1]) / 1e6 : 0,
    detalle: precioTx ? "prompts y revisión, ≈ " + TOKENS_POR_CORTE.entrada + " + " + TOKENS_POR_CORTE.salida + " tokens por corte" : "sin tarifa conocida para " + (tx.modelo || "este modelo"),
  };

  const lista = TAREAS.map((id) => {
    const t = tareas[id];
    const fallos = id === "texto" ? 0 : mg[id];
    // La boca de MAGI-2 no se paga; su margen es la reserva de rehacer las tomas con boca con el lipsync de respaldo.
    const conMargen = t.reserva !== undefined ? (fallos ? t.reserva : 0) : t.base * (1 + fallos);
    return { id, nombre: NOMBRE_TAREA[id], detalle: t.detalle, base: r2(t.base), conMargen: r2(conMargen), fallos, caracteres: t.caracteres,
      ...(t.tomas ? { tomas: t.tomas, separado: t.separado } : {}), ...(t.sand ? { sand: r2(t.sand), sandConMargen: r2(t.sand * (1 + fallos)) } : {}) };
  });
  const de = (prov) => lista.filter((t) => PROVEEDOR_DE[t.id] === prov);
  const total = (ts, k) => r2(suma(ts.map((t) => t[k])));
  // Lo que va por lote a Sand AI se recarga en Sand AI, no en WaveSpeed.
  const sand = lista.find((t) => t.sand);
  const enSand = { base: sand?.sand || 0, conMargen: sand?.sandConMargen || 0 };
  return {
    tareas: lista,
    base: total(lista, "base"),
    conMargen: total(lista, "conMargen"),
    proveedores: [
      { id: "wavespeed", nombre: "WaveSpeed", que: "referencias, imagen, video, lipsync", base: r2(total(de("wavespeed"), "base") - enSand.base), conMargen: r2(total(de("wavespeed"), "conMargen") - enSand.conMargen) },
      ...(sand ? [{ id: "sand", nombre: "Sand AI", que: "tomas por lote", base: enSand.base, conMargen: enSand.conMargen }] : []),
      { id: "elevenlabs", nombre: "ElevenLabs", que: "voces, efectos, música", base: total(de("elevenlabs"), "base"), conMargen: total(de("elevenlabs"), "conMargen") },
      { id: tx.proveedor || "texto", nombre: tx.nombre || "Textos", que: "textos", base: tareas.texto.base ? r2(tareas.texto.base) : 0, conMargen: r2(tareas.texto.base) },
    ],
  };
}

/** Huella de lo que se aprobó: si cambia la propuesta, un modelo o el margen, el presupuesto «cambió». */
export function firmaPresupuesto(datos, eleccion, margen) {
  const texto = JSON.stringify([datos.cortes.map((c) => [c.d, c.lip ? 1 : 0, c.chars]), datos.narracion, datos.musica, datos.idiomasEleven,
    eleccion.imagen, eleccion.video, eleccion.lipsync, eleccion.voces, eleccion.tomas ? 1 : 0, eleccion.lote ? 1 : 0, datos.cortes.map((c) => c.grupo || ""), eleccion.texto?.modelo || "", TAREAS_HUELLA.map((t) => margen?.[t] ?? ""),
    // Referencias solo cuenta si se cambió algo, para no pedir otra aprobación en los videos de antes.
    ...((eleccion.referencias || "collage") !== "collage" || (margen?.referencias ?? MARGEN_INICIAL.referencias) !== MARGEN_INICIAL.referencias ? [eleccion.referencias || "", margen?.referencias ?? ""] : [])]);
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = (h * 33 + texto.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Lo que se guarda en el proyecto: margen elegido y la aprobación (monto, fecha y huella). */
export function restaurarPresupuesto(raw) {
  const margen = { ...MARGEN_INICIAL };
  for (const k of Object.keys(MARGEN_INICIAL)) margen[k] = entero(raw?.margen?.[k], 0, MARGEN_MAX, MARGEN_INICIAL[k]);
  const a = raw?.aprobado;
  const num = (v) => (Number.isFinite(v) && v >= 0 && v < 1e6 ? r2(v) : null);
  const aprobado = a && typeof a === "object" && typeof a.at === "string" && !Number.isNaN(Date.parse(a.at)) && num(a.base) !== null && num(a.conMargen) !== null ? {
    at: a.at.slice(0, 40), base: num(a.base), conMargen: num(a.conMargen), firma: String(a.firma || "").slice(0, 20),
    proveedores: Array.isArray(a.proveedores) ? a.proveedores.slice(0, 5).flatMap((p) => p && typeof p.id === "string" && num(p.conMargen) !== null && num(p.base) !== null
      ? [{ id: p.id.slice(0, 20), nombre: String(p.nombre || "").slice(0, 40), base: num(p.base), conMargen: num(p.conMargen) }] : []) : [],
    tareas: Array.isArray(a.tareas) ? a.tareas.slice(0, TAREAS.length).flatMap((t) => t && TAREAS.includes(t.id) && num(t.base) !== null && num(t.conMargen) !== null
      ? [{ id: t.id, base: num(t.base), conMargen: num(t.conMargen), fallos: entero(t.fallos, 0, MARGEN_MAX, 0), caracteres: num(t.caracteres) ?? undefined }] : []) : [],
  } : null;
  // «rec»: las voces se graban (no cuestan). Si no, se usa el modelo de ElevenLabs del proyecto.
  // propio: tareas que se hacen por tu cuenta (sin IA) y los cortes que se cambiaron a mano (src/dominio/por-mi-cuenta.js).
  // tomas: animar con tomas largas de MAGI-2 (recomendado en un proyecto nuevo; uno anterior sigue como estaba).
  // boca: con tomas, la boca la hace MAGI-2 y el lipsync aparte queda de respaldo.
  const nuevo = !raw || typeof raw !== "object";
  const tomas = typeof raw?.tomas === "boolean" ? raw.tomas : nuevo;
  const boca = typeof raw?.boca === "boolean" ? raw.boca : nuevo;
  // lote: las tomas largas se hacen por lote con Sand AI (US$ 0,05/s). Solo si se elige.
  return { margen, aprobado, voces: raw?.voces === "rec" ? "rec" : "", propio: restaurarPropio(raw?.propio), tomas, boca, lote: raw?.lote === true,
    referencias: raw?.referencias === MIO || REFERENCIAS.includes(raw?.referencias) ? raw.referencias : "collage" };
}

/** Qué aprueba el botón: el cálculo de ahora, con su fecha y su huella. */
export function aprobar(calculo, firma, at) {
  return {
    at, base: calculo.base, conMargen: calculo.conMargen, firma,
    proveedores: calculo.proveedores.map(({ id, nombre, base, conMargen }) => ({ id, nombre, base, conMargen })),
    tareas: calculo.tareas.map(({ id, base, conMargen, fallos, caracteres }) => ({ id, base, conMargen, fallos, ...(caracteres !== undefined ? { caracteres } : {}) })),
  };
}

/** A qué tarea pertenece un gasto anotado en Gastos IA. */
export function tareaDelGasto(g) {
  const p = String(g.purpose || "");
  if (g.provider === "sand") return "video";
  if (g.provider === "wavespeed") {
    if (/lipsync/i.test(p)) return "lipsync";
    if (/^(Video del corte|Toma de los cortes)/.test(p)) return "video";
    if (/^(Hoja de|Collage de)/.test(p)) return "referencias";
    return "imagen";
  }
  if (g.provider === "elevenlabs") return /^(Efecto|Música)/i.test(p) || /music|sound/i.test(String(g.model || "")) ? "sonido" : "voces";
  return "texto";
}

/**
 * Lo gastado de verdad desde que se aprobó el presupuesto, por tarea, con los reintentos usados.
 * @param {Array<any>} gastos state.aiUsage
 * @param {string} desde fecha de la aprobación (lo de antes, como el guion, ya estaba pagado)
 */
export function gastoReal(gastos, desde) {
  const t0 = Date.parse(desde) || 0;
  const por = Object.fromEntries(TAREAS.map((t) => [t, { gastado: 0, veces: 0, cortes: new Set() }]));
  for (const g of gastos || []) {
    if (!(Date.parse(g.at) >= t0) || g.cost === null || !Number.isFinite(g.cost)) continue;
    const t = por[tareaDelGasto(g)];
    t.gastado += g.cost;
    const corte = /\bcorte (\d+)/i.exec(String(g.purpose || ""));
    if (corte) { t.veces++; t.cortes.add(Number(corte[1])); }
  }
  const tareas = TAREAS.map((id) => ({ id, gastado: r2(por[id].gastado), veces: por[id].veces, cortes: por[id].cortes.size, reintentos: Math.max(0, por[id].veces - por[id].cortes.size) }));
  const de = (prov) => r2(suma(tareas.filter((t) => (prov === "texto" ? !PROVEEDOR_DE[t.id] : PROVEEDOR_DE[t.id] === prov)).map((t) => t.gastado)));
  // Las tomas por lote de Sand AI cuentan como video, pero no salen del saldo de WaveSpeed.
  const sand = r2(suma((gastos || []).filter((g) => g.provider === "sand" && Date.parse(g.at) >= t0 && Number.isFinite(g.cost)).map((g) => g.cost)));
  return { tareas, total: r2(suma(tareas.map((t) => t.gastado))), proveedores: { wavespeed: r2(de("wavespeed") - sand), sand, elevenlabs: de("elevenlabs"), texto: de("texto") } };
}

/** Estado frente al presupuesto: bajo la base, pasó la base o pasó también el margen. Solo para avisar. */
export function estadoGasto(gastado, base, conMargen) {
  if (gastado > conMargen + 0.005) return "margen";
  if (gastado > base + 0.005) return "base";
  return "ok";
}

// ---------- Precios y fuentes (editables a mano) ----------

/** De dónde sale cada precio y cuándo se revisó. Los WaveSpeed y ElevenLabs marcados 15-dic se revisaron ese día en su página. */
export const FUENTES = [
  { grupo: "Imagen · por imagen", filas: [
    { clave: "wave:image:nano-banana", url: "https://wavespeed.ai/models/google/nano-banana-2.1/text-to-image", revisado: "2026-12-15", nota: "Con 10 % de descuento de WaveSpeed; sin él: 0,04 · 0,06 · 0,135." },
    { clave: "wave:image:nano-banana-pro", url: "https://wavespeed.ai/models/google/nano-banana-pro/text-to-image", revisado: "2026-12-12" },
    { clave: "wave:image:seedream", url: "https://wavespeed.ai/models/bytedance/seedream-v5.0-pro", revisado: "2026-12-12" },
    { clave: "wave:image:flux", url: "https://wavespeed.ai/models/black-forest-labs/flux-3/text-to-image", revisado: "2026-12-12" },
  ] },
  { grupo: "Video · por segundo", filas: [
    { clave: "wave:video:magi", url: "https://wavespeed.ai/models/sand-ai/magi-2/image-to-video", revisado: "2026-12-15", nota: "De 4 a 30 s." },
    { clave: "wave:video:kling", url: "https://wavespeed.ai/models/kwaivgi/kling-v4.0/image-to-video", revisado: "2026-12-15", nota: "Mínimo 3 s." },
    { clave: "wave:video:seedance", url: "https://wavespeed.ai/models/bytedance/seedance-2.5-flash/image-to-video", revisado: "2026-12-15", nota: "Mínimo 4 s." },
  ] },
  { grupo: "Lipsync · por segundo", filas: [
    { clave: "wave:talk:infinitetalk", url: "https://wavespeed.ai/models/wavespeed-ai/infinitetalk", revisado: "2026-12-15", nota: "Mínimo 3 s." },
    { clave: "wave:lip:infinitetalk", url: "https://wavespeed.ai/models/wavespeed-ai/infinitetalk/video-to-video", revisado: "2026-12-12" },
    { clave: "wave:lip:sync3", url: "https://wavespeed.ai/models/sync/lipsync-3", revisado: "2026-12-15" },
    { clave: "wave:talk:sync", url: "https://wavespeed.ai/models/sync/lipsync-3/avatar", revisado: "2026-12-12" },
    { clave: "wave:lip:sync2", url: "https://wavespeed.ai/models/sync/lipsync-2-pro", revisado: "2026-12-12" },
    { clave: "wave:lip:kling", url: "https://wavespeed.ai/models/kwaivgi/kling-lipsync/audio-to-video", revisado: "2026-12-12" },
    { clave: "wave:talk:seedance", url: "https://wavespeed.ai/models/bytedance/seedance-2.5/talking-avatar", revisado: "2026-12-12" },
  ] },
  { grupo: "ElevenLabs", filas: [
    ...Object.keys(ELEVEN_MODELS).map((id) => ({ clave: "eleven:" + id, url: "https://elevenlabs.io/pricing/api", revisado: "2026-12-15" })),
    { clave: "sonido:efectos", url: "https://elevenlabs.io/pricing/api", revisado: "2026-12-15" },
    { clave: "sonido:musica", url: "https://elevenlabs.io/pricing/api", revisado: "2026-12-15" },
  ] },
  { grupo: "Textos · por millón de tokens", filas: Object.keys(AI_PRICES).filter((m) => /^(gemini|claude)/.test(m)).map((m) => ({
    clave: "texto:" + m, url: m.startsWith("gemini") ? "https://ai.google.dev/gemini-api/docs/pricing" : "https://claude.com/pricing", revisado: ["gemini-4-neon", "claude-fable-5-2"].includes(m) ? "2026-12-17" : "2026-12-12",
    nota: AI_PRICES_2027[m] ? "Sube a " + AI_PRICES_2027[m].join(" / ") + " el 1-ene-2027." : "",
  })) },
];

const GRUPOS_WAVE = { image: WAVE_IMAGE_MODELS, video: WAVE_VIDEO_MODELS, lip: WAVE_LIPSYNC_MODELS, talk: WAVE_TALK_MODELS };
// Copia de los precios originales, para mostrar «tuyo» y poder volver al de la fuente.
const ORIGINAL = {};

/** Dónde vive el precio de una clave: { tabla, campos } con los precios actuales (objeto que se puede cambiar). */
function lugar(clave) {
  const [tipo, a, b] = clave.split(":");
  if (tipo === "wave" && GRUPOS_WAVE[a]?.[b]) return { obj: GRUPOS_WAVE[a][b].prices, nombre: GRUPOS_WAVE[a][b].name.split(" · ")[0], unidad: a === "image" ? "por imagen" : "por segundo" };
  if (tipo === "eleven" && ELEVEN_MODELS[a]) return { obj: ELEVEN_MODELS[a], campo: "price", nombre: "ElevenLabs " + ELEVEN_MODELS[a].name.split(" · ")[0], unidad: "por mil caracteres" };
  if (tipo === "sonido" && a in SONIDO_PRECIOS) return { obj: SONIDO_PRECIOS, campo: a, nombre: a === "efectos" ? "Efectos de sonido" : "Música", unidad: "por minuto" };
  if (tipo === "texto" && AI_PRICES[a]) return { obj: AI_PRICES[a], par: true, nombre: a, unidad: "entrada / salida por millón" };
  return null;
}

/** Los precios de una clave como lista de { res, valor } (res vacío si es un solo precio). */
export function preciosDe(clave) {
  const l = lugar(clave);
  if (!l) return null;
  if (!(clave in ORIGINAL)) ORIGINAL[clave] = JSON.stringify(l.par ? [...l.obj] : l.campo ? l.obj[l.campo] : { ...l.obj });
  const valores = l.par ? [{ res: "entrada", valor: l.obj[0] }, { res: "salida", valor: l.obj[1] }]
    : l.campo ? [{ res: "", valor: l.obj[l.campo] }] : Object.entries(l.obj).map(([res, valor]) => ({ res, valor }));
  return { nombre: l.nombre, unidad: l.unidad, valores, propio: JSON.stringify(l.par ? [...l.obj] : l.campo ? l.obj[l.campo] : { ...l.obj }) !== ORIGINAL[clave] };
}

/** Cambia un precio (a mano). Devuelve false si la clave o el valor no sirven. */
export function cambiarPrecio(clave, res, valor) {
  const l = lugar(clave);
  const v = Number(valor);
  if (!l || !Number.isFinite(v) || v < 0 || v > 1000) return false;
  preciosDe(clave);
  if (l.par) { const i = res === "salida" ? 1 : 0; l.obj[i] = v; return true; }
  if (l.campo) { l.obj[l.campo] = v; return true; }
  if (!(res in l.obj)) return false;
  l.obj[res] = v;
  return true;
}

/** Vuelve al precio de la fuente. */
export function restaurarPrecio(clave) {
  const l = lugar(clave);
  if (!l || !(clave in ORIGINAL)) return;
  const o = JSON.parse(ORIGINAL[clave]);
  if (l.par) { l.obj[0] = o[0]; l.obj[1] = o[1]; } else if (l.campo) l.obj[l.campo] = o; else Object.assign(l.obj, o);
}

/** Los precios cambiados a mano, para guardarlos en el navegador: { clave: { res: valor } }. */
export function preciosPropios() {
  const out = {};
  for (const g of FUENTES) for (const f of g.filas) {
    const p = preciosDe(f.clave);
    if (p?.propio) out[f.clave] = Object.fromEntries(p.valores.map((v) => [v.res, v.valor]));
  }
  return out;
}

/** Aplica precios guardados a mano (se ignora lo que no corresponda a un modelo conocido). */
export function aplicarPreciosPropios(raw) {
  if (!raw || typeof raw !== "object") return;
  for (const [clave, valores] of Object.entries(raw)) {
    if (!valores || typeof valores !== "object") continue;
    for (const [res, valor] of Object.entries(valores)) cambiarPrecio(clave, res, valor);
  }
}

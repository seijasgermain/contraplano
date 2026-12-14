// Reglas de la llave del dispositivo para gastar (sin base de datos ni red: se prueban solas).
// Aprobado por Belkis el 14-dic-2026: permiso de 30 días, huella al momento sobre US$ 2, la administración
// aprueba los dispositivos nuevos, y una llave renovada por la administración queda activa sin otra huella.
import { WAVE_IMAGE_MODELS, WAVE_LIPSYNC_MODELS, WAVE_TALK_MODELS, WAVE_VIDEO_MODELS } from "../../compartido/modelos-wavespeed.js";

const DIA = 86400;
export const PERMISO_DIAS = 30;
export const PERMISO_SEGUNDOS = PERMISO_DIAS * DIA;
export const UMBRAL_GASTO_GRANDE = 2;
// Una firma con huella vale para un gasto grande o una acción de seguridad durante 5 minutos.
export const FIRMA_FRESCA = 5 * 60;
export const RETO_SEGUNDOS = 5 * 60;

/** Estado visible de una llave: activa, vencida, pendiente (sin aprobar) o quitada. */
export function estadoDeLlave(llave, ahora) {
  if (!llave) return "quitada";
  if (llave.estado === "activa") return llave.vence > ahora ? "activa" : "vencida";
  return llave.estado;
}

/** La llave queda activa al crearla solo si es de la administración y todavía no hay ninguna llave activa
 *  de la administración (el primer equipo), o si el Worker tiene LLAVE_ADMIN_LIBRE="si" (recuperación). */
export function activaAlCrear({ rol, hayLlaveDeAdmin, libre }) {
  return rol === "admin" && (!hayLlaveDeAdmin || libre);
}

/** Nombre corto del equipo a partir del navegador: «Android · Chrome», «iPhone · Safari», «Windows · Edge». */
export function nombreDeEquipo(agente = "") {
  const a = String(agente);
  const sistema = /iPhone/.test(a) ? "iPhone" : /iPad/.test(a) ? "iPad" : /Android/.test(a) ? "Android" : /Mac OS X|Macintosh/.test(a) ? "Mac"
    : /Windows/.test(a) ? "Windows" : /CrOS/.test(a) ? "Chromebook" : /Linux/.test(a) ? "Linux" : "Equipo";
  const navegador = /Edg\//.test(a) ? "Edge" : /OPR\//.test(a) ? "Opera" : /SamsungBrowser/.test(a) ? "Samsung Internet" : /Firefox\//.test(a) ? "Firefox"
    : /CriOS|Chrome\//.test(a) ? "Chrome" : /Safari\//.test(a) ? "Safari" : "";
  return navegador ? sistema + " · " + navegador : sistema;
}

const TODOS_LOS_MODELOS = [WAVE_IMAGE_MODELS, WAVE_VIDEO_MODELS, WAVE_LIPSYNC_MODELS, WAVE_TALK_MODELS].flatMap((grupo) => Object.values(grupo));
const modeloDeRuta = (ruta) => TODOS_LOS_MODELOS.find((modelo) => modelo.path === ruta || modelo.refPath === ruta);

/**
 * Costo estimado (US$) de una llamada antes de hacerla. Se toma el mayor entre lo que calcula la nube
 * con el cuerpo del pedido (modelo, resolución y segundos) y lo que declara la app (que sabe la duración del audio).
 */
export function costoEstimado(servicio, ruta, cuerpo, declarado = 0) {
  let propio = 0;
  if (servicio === "wavespeed") {
    const modelo = modeloDeRuta(ruta);
    if (modelo) {
      const precios = modelo.prices || {};
      const resolucion = cuerpo?.resolution && precios[cuerpo.resolution] !== undefined ? cuerpo.resolution : modelo.resolution;
      const precio = Number(precios[resolucion] ?? Math.max(0, ...Object.values(precios))) || 0;
      const porSegundo = Object.values(WAVE_VIDEO_MODELS).includes(modelo);
      const segundos = Number(cuerpo?.duration);
      if (porSegundo) propio = precio * (Number.isFinite(segundos) && segundos > 0 ? segundos : modelo.max || 0);
      else if (modelo.minBill !== undefined) propio = precio * Math.max(modelo.minBill, Number.isFinite(segundos) && segundos > 0 ? segundos : 0);
      else propio = precio;
    }
  }
  const declaradoValido = Number.isFinite(Number(declarado)) && Number(declarado) > 0 ? Number(declarado) : 0;
  return Math.round(Math.max(propio, declaradoValido) * 10000) / 10000;
}

export const esGastoGrande = (costo, umbral = UMBRAL_GASTO_GRANDE) => Number(costo) > umbral;

/** Las llamadas que gastan dinero y por eso piden la llave (subir una foto de referencia o pedir el saldo no gastan). */
export function gasta(servicio, ruta, metodo) {
  if (metodo !== "POST") return false;
  if (servicio === "wavespeed") return ruta !== "/api/v3/media/upload/binary";
  return ["gemini", "claude", "openai", "elevenlabs"].includes(servicio);
}

/** Firma reciente (para gasto grande o acción de seguridad). */
export const firmaFresca = (firmadoEn, ahora) => Number(firmadoEn) > 0 && ahora - Number(firmadoEn) <= FIRMA_FRESCA;

/** Lo que el navegador puede saber de una llave (nunca la clave pública ni el contador). */
export const publicoLlave = (llave) => llave && ({ id: llave.id, nombre: llave.nombre, estado: llave.estado, vence: llave.vence || null });

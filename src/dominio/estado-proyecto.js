// Estado de un proyecto en la lista: activo, archivado (aparte, se recupera) o desechado (la app ya no lo muestra).
// Pedido de Belkis, 15-dic-2026. El estado viaja en proyecto.json y, en Drive, también en las propiedades del archivo
// (appProperties.estado) para filtrar la lista sin abrir cada proyecto. Sin DOM: se prueba en tests/unitarias.

export const ESTADOS = ["activo", "archivado", "desechado"];

/** Estado guardado; lo de antes (sin campo) o lo desconocido cuenta como activo. */
export const restaurarEstado = (valor) => (ESTADOS.includes(valor) ? valor : "activo");

/** Estado de un proyecto leído o de un archivo de Drive (por sus propiedades). */
export const estadoDe = (cosa) => restaurarEstado(cosa?.estado ?? cosa?.appProperties?.estado);

/**
 * Reparte una lista en activos y archivados; los desechados no van en ninguna.
 * @template T
 * @param {T[]} lista
 * @param {(item: T) => string} [estadoDeItem]
 * @returns {{ activos: T[], archivados: T[] }}
 */
export function repartirPorEstado(lista, estadoDeItem = estadoDe) {
  const activos = [];
  const archivados = [];
  for (const item of lista) {
    const estado = estadoDeItem(item);
    if (estado === "archivado") archivados.push(item);
    else if (estado === "activo") activos.push(item);
  }
  return { activos, archivados };
}

/**
 * Archivados de varias fuentes (Drive, carpeta, navegador) en una sola lista, sin repetir el mismo proyecto:
 * gana la primera fuente en que aparece (el orden de las listas que se pasan).
 * @param {Array<Array<{ id: string }>>} listas
 */
export function juntarSinRepetir(listas) {
  const vistos = new Set();
  const juntos = [];
  for (const lista of listas) {
    for (const item of lista) {
      if (!item?.id || vistos.has(item.id)) continue;
      vistos.add(item.id);
      juntos.push(item);
    }
  }
  return juntos;
}

/** El proyecto con otro estado, como copia; `updated` avanza para que los otros dispositivos lo tomen como lo último. */
export function conEstado(proyecto, estado, ahora) {
  return { ...proyecto, estado: restaurarEstado(estado), updated: ahora };
}

/** Texto corto de lo que espera subir en este navegador, para la confirmación de desechar. */
export function resumenPendientes(nombres) {
  const n = nombres.length;
  if (!n) return "";
  return n === 1 ? "1 archivo generado que espera subir a Drive" : n + " archivos generados que esperan subir a Drive";
}

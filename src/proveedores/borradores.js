// Repositorio de borradores en este navegador: un proyecto por clave, más cuál es el que estaba abierto.
// Recibe el almacén (separado por cuenta en almacen.js); no sabe nada de pantallas ni de Drive.
export const PROJECT_PREFIX = "contraplano:project:";
export const ACTIVE_PROJECT = "contraplano:active";

/** @param {{ almacen: { getItem: Function, setItem: Function, removeItem: Function, claves: () => string[] } }} piezas */
export function crearBorradores({ almacen }) {
  return {
    /** El proyecto guardado con ese id, tal como quedó (sin revisar), o null. */
    leer(id) {
      try { return JSON.parse(almacen.getItem(PROJECT_PREFIX + id) || "null"); } catch { return null; }
    },
    /** Guarda el proyecto; con `activo`, también lo marca como el abierto. Devuelve false si el navegador no dejó. */
    guardar(project, { activo = false } = {}) {
      try {
        almacen.setItem(PROJECT_PREFIX + project.id, JSON.stringify(project));
        if (activo) almacen.setItem(ACTIVE_PROJECT, project.id);
        return true;
      } catch {
        return false;
      }
    },
    /** Quita el borrador de este navegador (desechar). Devuelve false si el navegador no dejó. */
    quitar(id) {
      try {
        almacen.removeItem(PROJECT_PREFIX + id);
        if (almacen.getItem(ACTIVE_PROJECT) === id) almacen.removeItem(ACTIVE_PROJECT);
        return true;
      } catch {
        return false;
      }
    },
    /** Id del proyecto que estaba abierto, o "". */
    activo() {
      try { return almacen.getItem(ACTIVE_PROJECT) || ""; } catch { return ""; }
    },
    /** Todos los borradores legibles; uno dañado no esconde a los demás. */
    todos() {
      const found = [];
      let claves;
      try { claves = almacen.claves(); } catch { return found; }
      for (const clave of claves) {
        if (!clave.startsWith(PROJECT_PREFIX)) continue;
        try { found.push(JSON.parse(almacen.getItem(clave))); } catch { /* Se salta el dañado. */ }
      }
      return found;
    },
  };
}

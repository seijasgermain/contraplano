// El proyecto abierto (estado central) con aviso a quien se suscriba: patrón observador.
// Abrir o guardar no pinta nada: las pantallas y la copia en Drive escuchan los eventos y reaccionan.
//   "abierto"  (proyecto)          → se cambió de proyecto
//   "guardado" ({ proyecto, ok, cambio }) → se guardó el borrador en el navegador (ok = false si no se pudo)

/** @param {{ borradores: ReturnType<typeof import("../proveedores/borradores.js").crearBorradores> }} piezas */
export function crearProyectoActual({ borradores }) {
  let actual = null;
  const oyentes = new Map();

  function emitir(evento, dato) {
    for (const oyente of [...(oyentes.get(evento) || [])]) {
      try { oyente(dato); } catch (error) { console.error(error); }
    }
  }

  return {
    actual: () => actual,
    /** Escucha un evento; devuelve la función para dejar de escuchar. */
    al(evento, oyente) {
      if (!oyentes.has(evento)) oyentes.set(evento, new Set());
      oyentes.get(evento).add(oyente);
      return () => oyentes.get(evento).delete(oyente);
    },
    abrir(proyecto) {
      actual = proyecto;
      emitir("abierto", proyecto);
      return proyecto;
    },
    /** Guarda el borrador del proyecto abierto. `cambio` dice si es un cambio de la persona (va a Drive). */
    guardar({ cambio = true } = {}) {
      if (!actual) return false;
      const ok = borradores.guardar(actual, { activo: true });
      emitir("guardado", { proyecto: actual, ok, cambio });
      return ok;
    },
  };
}

// Cola de guardado en Google Drive: junta los cambios de cada proyecto, espera un momento y los sube en orden.
// Si falla, el trabajo vuelve a la cola para el próximo intento; un conflicto se entrega para que la persona elija.
// No conoce Drive ni las pantallas: recibe cómo guardar, cómo comprobar la conexión y a quién avisar.

/**
 * @param {{
 *   guardar: (trabajo: { project: object, exports: boolean }) => Promise<unknown>,
 *   preparar: () => Promise<string | null>,      estado que impide guardar ("auth", "offline"…) o null si se puede
 *   clasificar: (error: Error) => { state: string, lastError?: string },
 *   alEstado: (estado: { state: string, savedAt?: string, lastError?: string }) => void,
 *   alConflicto: (conflicto: object) => void,
 *   alTerminar?: () => void,
 *   reloj?: () => string,
 *   poner?: typeof setTimeout, quitar?: typeof clearTimeout,
 * }} piezas
 */
export function crearColaDrive({ guardar, preparar, clasificar, alEstado, alConflicto, alTerminar = () => {}, reloj = () => new Date().toISOString(), poner = (...a) => setTimeout(...a), quitar = (...a) => clearTimeout(...a) }) {
  const pendientes = new Map();
  let ocupada = false;
  let temporizador = 0;

  async function vaciar() {
    if (ocupada || !pendientes.size) return;
    const problema = await preparar();
    if (problema) { alEstado({ state: problema }); return; }
    ocupada = true;
    alEstado({ state: "saving" });
    let final;
    try {
      while (pendientes.size) {
        const [id, trabajo] = pendientes.entries().next().value;
        pendientes.delete(id);
        try {
          await guardar(trabajo);
        } catch (error) {
          if (!pendientes.has(id)) pendientes.set(id, trabajo);
          throw error;
        }
      }
      final = { state: "saved", savedAt: reloj() };
      poner(alTerminar, 0);
    } catch (error) {
      if (error.conflict) {
        pendientes.delete(error.conflict.project.id);
        final = { state: "conflict" };
        alConflicto(error.conflict);
      } else {
        final = clasificar(error);
      }
    } finally {
      ocupada = false;
    }
    alEstado(final);
  }

  return {
    /** Agrega (o reemplaza) el proyecto en la cola. Exportar se conserva si algún cambio anterior lo pidió. */
    encolar(project, { exports = false } = {}) {
      const anterior = pendientes.get(project.id);
      pendientes.set(project.id, { project, exports: exports || Boolean(anterior?.exports) });
      quitar(temporizador);
    },
    /** Sube en un momento (2,5 s, para juntar cambios seguidos) o ya. */
    programar(ahora = false) {
      quitar(temporizador);
      temporizador = poner(vaciar, ahora ? 0 : 2500);
    },
    vaciar,
    pendientes: () => pendientes.size,
    /** ¿Ese proyecto tiene cambios esperando para subir? */
    tiene: (id) => pendientes.has(id),
    ocupada: () => ocupada,
    olvidar: (id) => pendientes.delete(id),
  };
}

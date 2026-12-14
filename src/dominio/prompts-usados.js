// Marcas de los prompts (copiado / usado) por corte y tipo, guardadas en project.promptLog.
// Una marca vale para un texto concreto (hash): si el prompt cambia, la marca deja de valer.
//   "pending" sin marca · "copied" copiado y sin cambios · "used" usado y sin cambios · "stale" usado pero el texto cambió

/** Estado de un prompt según su marca y el hash del texto actual. */
export function estadoDelPrompt(entry, hashActual) {
  if (!entry?.status) return "pending";
  const same = entry.hash === hashActual;
  if (entry.status === "used") return same ? "used" : "stale";
  return same ? "copied" : "pending";
}

const entradaDe = (log, key) => (log[key] ||= { status: "", hash: "" });

/** Borra la marca si ya no guarda nada (sin estado, nota ni archivos). */
export function limpiarEntrada(log, key) {
  const entry = log[key];
  if (entry && !entry.status && !entry.note && !entry.files?.length) delete log[key];
}

/** Marca como copiado (si no estaba usado). Devuelve true si cambió algo. */
export function marcarCopiado(log, key, hashActual, at) {
  if (estadoDelPrompt(log[key], hashActual) === "used") return false;
  const entry = entradaDe(log, key);
  entry.status = "copied";
  entry.copiedAt = at;
  entry.hash = hashActual;
  return true;
}

/**
 * Marca o desmarca como usado (patrón comando: devuelve cómo deshacerlo).
 * @returns {{ usado: boolean, deshacer: () => void }}
 */
export function alternarUsado(log, key, hashActual, at) {
  const before = log[key] ? { ...log[key] } : null;
  const entry = entradaDe(log, key);
  if (estadoDelPrompt(before, hashActual) === "used") {
    entry.status = entry.copiedAt ? "copied" : "";
    delete entry.usedAt;
    limpiarEntrada(log, key);
    return { usado: false, deshacer: () => restaurar(log, key, before) };
  }
  entry.status = "used";
  entry.usedAt = at;
  entry.hash = hashActual;
  return { usado: true, deshacer: () => restaurar(log, key, before) };
}

function restaurar(log, key, before) {
  if (before) log[key] = before;
  else delete log[key];
}

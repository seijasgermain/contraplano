// Reglas para guardar en Google Drive sin pisar cambios hechos en otro dispositivo.
// Drive sube su número de versión también por cambios internos suyos, así que la versión sola no basta:
// lo que decide es la fecha «updated» del proyecto que este dispositivo guardó o abrió por última vez.

/** ¿Hay que mirar el proyecto que está en Drive? Solo si su versión no es la última que conocemos. */
export const cambioEnOtroLado = (remoto, conocido) => (conocido?.version ? String(remoto.version) !== String(conocido.version) : true);

/**
 * ¿El proyecto de Drive es un conflicto real?
 * @param {{ otro: { updated: string } | null, proyecto: { updated: string }, conocido: { version?: string, updated?: string } | undefined, distinto: boolean }} datos
 *   otro: el proyecto leído de Drive (null si no se pudo leer) · distinto: si su contenido difiere del nuestro.
 */
export function esConflicto({ otro, proyecto, conocido, distinto }) {
  if (!otro || !distinto) return false;
  const nuestro = conocido?.updated ? otro.updated === conocido.updated : otro.updated <= proyecto.updated;
  return !nuestro && Boolean(conocido?.version || otro.updated > proyecto.updated);
}

/**
 * ¿Se trae el proyecto de Drive en lugar del que tiene este dispositivo? (al abrir la app o al volver a la pestaña)
 * Solo si en Drive es más nuevo y aquí no hay cambios sin subir: lo de este dispositivo es lo último que guardó o
 * abrió de Drive y no espera en la cola. Si hay cambios en los dos lados, decide el aviso de conflicto de siempre.
 * @param {{ local: { updated: string } | null, remoto: { updated: string, estado?: string } | null, conocido: { updated?: string } | undefined, pendiente: boolean }} datos
 */
export function traerDeDrive({ local, remoto, conocido, pendiente }) {
  if (!remoto || pendiente || remoto.estado === "desechado") return false;
  if (!local) return true;
  if (String(remoto.updated || "") <= String(local.updated || "")) return false;
  return Boolean(conocido?.updated) && local.updated === conocido.updated;
}

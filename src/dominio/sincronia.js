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

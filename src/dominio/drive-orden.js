// Orden de cada proyecto en Google Drive. Pedido de Belkis, 19-dic-2026 (maqueta aprobada «Cada persona en su Drive»):
// Mi unidad › Contraplano › Proyectos › «Título» con el guion y el proyecto arriba y las imágenes, los videos y los audios
// cada uno en su carpeta. «Ordenar en Drive» mueve lo que ya existe: solo cambia de carpeta, no borra ni copia nada.
// Sin DOM ni red: se prueba en tests/unitarias/drive-orden.test.js. La app y el reproductor usan las mismas reglas.

/** Subcarpetas del proyecto para lo generado o subido. `prop` marca la carpeta en Drive para volver a encontrarla. */
export const SUBCARPETAS = {
  imagenes: { nombre: "Imágenes", plural: ["imagen", "imágenes"] },
  videos: { nombre: "Videos", plural: ["video", "videos"] },
  audio: { nombre: "Audio", plural: ["audio", "audios"] },
};

/** La marca de una subcarpeta en appProperties. Audio usa la de antes (contraplanoAudioFolder) para no duplicarla. */
export function marcaSubcarpeta(clave, proyectoId) {
  return clave === "audio" ? { contraplanoAudioFolder: proyectoId } : { contraplanoSub: proyectoId + ":" + clave };
}

/** Nombre visible de la carpeta del proyecto: su título tal cual (Drive acepta tildes y espacios). */
export function nombreCarpetaProyecto(titulo) {
  const limpio = String(titulo || "").replace(/\s+/g, " ").trim();
  return (limpio || "Proyecto sin título").slice(0, 120);
}

/**
 * A qué subcarpeta va un archivo del proyecto, o null si se queda arriba (proyecto.json, guion.md, reproductor.json…).
 * Se decide por las marcas que la app pone al subir (appProperties) y, para lo subido en el reproductor, por el tipo.
 * @param {{ mimeType?: string, appProperties?: Record<string, string> }} archivo
 */
export function subcarpetaDe(archivo) {
  const props = archivo?.appProperties || {};
  const tipo = String(archivo?.mimeType || "");
  if (tipo === "application/vnd.google-apps.folder") return null;
  if (props.contraplanoAudio || props.contraplanoPlayerAudio) return "audio";
  const media = String(props.contraplanoMedia || "").split(":")[0];
  if (!media) return null;
  if (media === "image") return "imagenes";
  if (media === "audio") return "audio";
  if (media === "upload") return tipo.startsWith("image/") ? "imagenes" : tipo.startsWith("audio/") ? "audio" : "videos";
  return "videos"; // animation, video, lipsync y las tomas.
}

/** La subcarpeta para lo que se genera ahora (media «image:3», «animation:3», «audio:3»…). */
export const subcarpetaDeMedio = (media, mimeType = "") => subcarpetaDe({ mimeType, appProperties: { contraplanoMedia: String(media || "") } }) || "videos";

/**
 * Qué hace «Ordenar en Drive» con un proyecto, sin tocar nada todavía.
 * @param {{
 *   proyectoId: string, titulo: string,
 *   carpeta: { id: string, name?: string, parents?: string[], appProperties?: Record<string, string> },
 *   archivos: Array<{ id: string, name: string, mimeType?: string, size?: string|number, appProperties?: Record<string, string> }>,
 *   proyectosId?: string,
 * }} datos
 *   `archivos` son los que están sueltos en la carpeta del proyecto (no los de sus subcarpetas).
 * @returns {{ mover: Array<{ id: string, name: string, a: string, size: number }>, porCarpeta: Record<string, number>,
 *   renombrar: string, aProyectos: boolean, nada: boolean }}
 */
export function planOrden({ proyectoId, titulo, carpeta, archivos, proyectosId = "" }) {
  const mover = [];
  const porCarpeta = { imagenes: 0, videos: 0, audio: 0 };
  for (const archivo of archivos || []) {
    const props = archivo.appProperties || {};
    if (props.contraplanoId && props.contraplanoId !== proyectoId) continue; // De otro proyecto: no se toca.
    const a = subcarpetaDe(archivo);
    if (!a) continue;
    mover.push({ id: archivo.id, name: archivo.name, a, size: Number(archivo.size) || 0 });
    porCarpeta[a]++;
  }
  const nombre = nombreCarpetaProyecto(titulo);
  const renombrar = carpeta?.name === nombre ? "" : nombre;
  const aProyectos = Boolean(proyectosId) && !(carpeta?.parents || []).includes(proyectosId);
  return { mover, porCarpeta, renombrar, aProyectos, nada: !mover.length && !renombrar && !aProyectos };
}

/** «24 imágenes», «1 video»… */
export function textoCantidad(clave, n) {
  const [uno, varios] = SUBCARPETAS[clave].plural;
  return n + " " + (n === 1 ? uno : varios);
}

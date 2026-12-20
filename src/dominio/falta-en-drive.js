// Qué de un proyecto todavía no está en Google Drive («Subir lo que falta», pedido de Belkis, 20-dic-2026).
// Compara el registro de archivos generados del proyecto (promptLog) con lo que hay en su Drive. Sin pantallas ni red.

const MARCAS = new Set(["image", "animation"]);

/** ¿Este archivo de Drive es el registrado? En Drive se llama corte-07.png aunque en Descargas quedara carpeta-corte-07.png. */
const mismoArchivo = (archivo, nombre, marca) =>
  archivo.appProperties?.contraplanoMedia === marca && (archivo.name === nombre || nombre.endsWith("-" + archivo.name));

/**
 * @param {{ promptLog?: Record<string, { files?: Array<{ file: string, at?: string, drive?: string, full?: string, fullDrive?: string }> }> }} proyecto
 * @param {Array<{ id: string, name: string, appProperties?: Record<string, string> }>} enDrive
 *   los archivos de Drive con el id de este proyecto (contraplanoId), incluido proyecto.json si ya está.
 * @returns {{ proyecto: boolean, archivos: Array<{ indice: number, tipo: "image" | "animation", nombre: string, completo: boolean, lipsync: boolean, at: string, id: string }> }}
 *   proyecto: falta proyecto.json · archivos: los que no tienen id de Drive; `id` es el de Drive si ya estaba subido
 *   (solo hay que anotarlo) o "" si hay que subirlo.
 */
export function faltanEnDrive(proyecto, enDrive) {
  const archivos = [];
  for (const [clave, entrada] of Object.entries(proyecto?.promptLog || {})) {
    const [numero, tipo] = clave.split(":");
    const indice = Number(numero);
    if (!MARCAS.has(tipo) || !Number.isInteger(indice)) continue;
    const marca = tipo + ":" + indice;
    for (const registro of entrada?.files || []) {
      const piezas = [[registro.file, registro.drive, false]];
      if (registro.full) piezas.push([registro.full, registro.fullDrive, true]);
      for (const [nombre, id, completo] of piezas) {
        if (!nombre || id || archivos.some(item => item.nombre === nombre && item.tipo === tipo && item.indice === indice)) continue;
        const encontrado = enDrive.find(archivo => mismoArchivo(archivo, nombre, marca));
        archivos.push({ indice, tipo, nombre, completo, lipsync: nombre.includes("-lipsync"), at: completo ? "" : registro.at || "", id: encontrado?.id || "" });
      }
    }
  }
  return { proyecto: !enDrive.some(archivo => archivo.name === "proyecto.json"), archivos };
}

/** Cuántos hay que subir de verdad (los que ya estaban en Drive solo se anotan). */
export const porSubir = (falta) => falta.archivos.filter(item => !item.id).length + (falta.proyecto ? 1 : 0);

/** «3 archivos y el proyecto», «1 archivo», «el proyecto»… o "" si no falta nada. */
export function textoFalta(falta) {
  const n = falta.archivos.filter(item => !item.id).length;
  const partes = [];
  if (n) partes.push(n + (n === 1 ? " archivo" : " archivos"));
  if (falta.proyecto) partes.push("el proyecto");
  return partes.join(" y ");
}

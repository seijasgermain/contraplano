// «Por mi cuenta»: hacer la imagen, el video, el lipsync o la toma en otra herramienta y subir el resultado.
// Diseño aprobado por Belkis el 17-dic-2026 («ok hagamoslo»). Se elige por tarea en el Presupuesto (para todo el
// proyecto) y se puede cambiar en un corte suelto. Nada de esto llama a la IA ni pide la huella.
// Sin DOM: se prueba en tests/unitarias/por-mi-cuenta.test.js.

/** Tareas que se pueden hacer por fuera. */
export const TAREAS_PROPIAS = ["imagen", "video", "lipsync"];
export const MIO = "mine";
const MAX_CORTES = 900;

/** Lo guardado en el presupuesto, limpio: { imagen, video, lipsync } en true/false y los cambios por corte. */
export function restaurarPropio(raw) {
  const tareas = Object.fromEntries(TAREAS_PROPIAS.map((t) => [t, raw?.tareas?.[t] === true]));
  const cortes = {};
  if (raw?.cortes && typeof raw.cortes === "object") {
    for (const [clave, valor] of Object.entries(raw.cortes).slice(0, MAX_CORTES)) {
      if (/^\d{1,3}:(imagen|video|lipsync)$/.test(clave) && (valor === "app" || valor === MIO)) cortes[clave] = valor;
    }
  }
  return { tareas, cortes };
}

/** ¿Este corte se hace por mi cuenta en esta tarea? Primero lo elegido en el corte; si no, lo del proyecto. */
export function esPropio(propio, corte, tarea) {
  const p = propio || {};
  const solo = p.cortes?.[corte + ":" + tarea];
  if (solo) return solo === MIO;
  return p.tareas?.[tarea] === true;
}

/** Elige en un corte. Si coincide con lo del proyecto, se quita el cambio para que siga lo del proyecto. */
export function elegirEnCorte(propio, corte, tarea, mio) {
  const p = restaurarPropio(propio);
  const clave = corte + ":" + tarea;
  if (p.tareas[tarea] === Boolean(mio)) delete p.cortes[clave];
  else p.cortes[clave] = mio ? MIO : "app";
  return p;
}

/** Elige para todo el proyecto (desde el Presupuesto). Los cortes que ya se cambiaron a mano se quedan como están. */
export function elegirEnProyecto(propio, tarea, mio) {
  const p = restaurarPropio(propio);
  p.tareas[tarea] = Boolean(mio);
  for (const clave of Object.keys(p.cortes)) if (clave.endsWith(":" + tarea) && (p.cortes[clave] === MIO) === Boolean(mio)) delete p.cortes[clave];
  return p;
}

/** «9:16» → 0,5625. */
export function proporcionDe(formato) {
  const [a, b] = String(formato || "").split(":").map(Number);
  return a > 0 && b > 0 ? a / b : 0;
}

/** «1080×1920 (9:16)» o «1024×1024 (1:1)». */
export function textoProporcion(ancho, alto) {
  if (!(ancho > 0 && alto > 0)) return "";
  const mcd = (a, b) => (b ? mcd(b, a % b) : a);
  const g = mcd(Math.round(ancho), Math.round(alto));
  let r = Math.round(ancho) / g + ":" + Math.round(alto) / g;
  const conocidas = ["9:16", "16:9", "1:1", "4:5", "5:4", "4:3", "3:4", "2:3", "3:2", "21:9", "2.39:1"];
  const cerca = conocidas.find((c) => Math.abs(proporcionDe(c) - ancho / alto) / proporcionDe(c) < 0.02);
  if (cerca) r = cerca;
  return Math.round(ancho) + "×" + Math.round(alto) + " (" + r + ")";
}

/** ¿El archivo tiene la proporción del proyecto? Se tolera un 2 % (tamaños como 1080×1916). */
export function mismaProporcion(ancho, alto, formato) {
  const meta = proporcionDe(formato);
  if (!meta || !(ancho > 0 && alto > 0)) return true;
  return Math.abs(ancho / alto - meta) / meta <= 0.02;
}

/** Segundos que conviene pedir en otra herramienta: el corte redondeado hacia arriba (mínimo 1). */
export const segundosAPedir = (duracion) => Math.max(1, Math.ceil((Number(duracion) || 0) - 0.001));

/**
 * Revisa un archivo subido para un corte. Devuelve los avisos (que se confirman antes de guardar) y si sobra video.
 * @param {{ tipo: "imagen"|"video", ancho?: number, alto?: number, duracion?: number }} archivo
 * @param {{ formato: string, duracion?: number }} corte duracion: la del corte, en segundos (solo videos)
 */
export function revisarSubida(archivo, corte) {
  const avisos = [];
  const proporcion = textoProporcion(archivo.ancho, archivo.alto);
  if (proporcion && !mismaProporcion(archivo.ancho, archivo.alto, corte.formato)) {
    avisos.push({ id: "proporcion", texto: "Tu " + (archivo.tipo === "imagen" ? "imagen" : "video") + " es " + proporcion + " y el proyecto es " + corte.formato + ". Si lo usas así, se verá con otra proporción." });
  }
  let sobra = 0;
  if (archivo.tipo === "video" && corte.duracion > 0) {
    const d = Number(archivo.duracion) || 0;
    if (!d) avisos.push({ id: "duracion", texto: "No pude leer cuánto dura este video. Se guarda como está, sin recortarlo." });
    else if (d < corte.duracion - 0.05) {
      avisos.push({ id: "corto", texto: "Tu video dura " + segundos(d) + " y el corte " + segundos(corte.duracion) + ". No se estira: el corte quedará " + segundos(corte.duracion - d) + " más corto." });
    } else sobra = Math.max(0, Math.round((d - corte.duracion) * 1000) / 1000);
  }
  return { avisos, sobra, proporcion };
}

/** Desde qué segundo entra el corte, dentro de lo que sobra. */
export const inicioValido = (inicio, sobra) => Math.max(0, Math.min(Number(sobra) || 0, Math.round((Number(inicio) || 0) * 10) / 10));

/** Nombre del modelo que queda en el registro del archivo: «subido por ti» o «subido por ti · Kling». */
export function modeloPropio(herramienta) {
  const h = String(herramienta || "").replace(/\s+/g, " ").trim().slice(0, 40);
  return "subido por ti" + (h ? " · " + h : "");
}
export const esModeloPropio = (modelo) => String(modelo || "").startsWith("subido por ti");

const segundos = (s) => String(Math.round(s * 10) / 10).replace(".", ",") + " s";

/**
 * Lo subido en el reproductor (public/reproductor.html) que la app todavía no anotó. El reproductor deja una lista
 * en este navegador; la app la lee al abrir el proyecto o cuando cambia, y la vacía.
 */
export function leerSubidasDelReproductor(texto) {
  let lista;
  try { lista = JSON.parse(texto || "[]"); } catch { return []; }
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 200).flatMap((s) => s && Number.isInteger(s.cut) && s.cut > 0 && typeof s.name === "string" && /^corte-\d{2,3}-subido-[a-z0-9]+\.[a-z0-9]{2,5}$/i.test(s.name)
    ? [{ cut: s.cut, name: s.name, kind: s.kind === "video" ? "video" : "image", at: typeof s.at === "string" ? s.at.slice(0, 40) : "", drive: typeof s.drive === "string" ? s.drive.slice(0, 100) : "", dur: Number.isFinite(s.dur) && s.dur > 0 ? Math.round(s.dur * 100) / 100 : undefined }]
    : []);
}

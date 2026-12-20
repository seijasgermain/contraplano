// Avance de los prompts escritos por lotes: cada lote que llega se guarda en el proyecto, para que un fallo en un lote
// (conexión cortada, IA saturada) no obligue a volver a pedir ni pagar los que ya llegaron (20-dic-2026, «Genesis 1»).
// Sirve solo para la misma propuesta (revisión), el mismo idioma y el mismo estilo. Sin DOM ni estado.

const texto = (valor, tope) => (typeof valor === "string" ? valor.trim().slice(0, tope) : "");

/** El avance guardado, si corresponde a esta propuesta, idioma y estilo; si no, null. */
export function avanceVigente(avance, { revision, lang, style }) {
  if (!avance || avance.revision !== revision || avance.lang !== lang || avance.style !== style) return null;
  return avance;
}

/** Arma el avance para guardar a partir de lo escrito (Map de índice → { image, video, summary, marks }). */
export function armarAvance(escritos, { revision, lang, style }) {
  return { revision, lang, style, items: [...escritos].map(([index, item]) => ({ index, ...item })) };
}

/** Lee el avance de un archivo sin confiar en él. Los prompts llegan como texto plano; marcas y resumen se limpian al usarlos. */
export function restaurarAvance(raw) {
  if (!raw || typeof raw !== "object" || !Number.isInteger(raw.revision) || !["en", "es"].includes(raw.lang) || typeof raw.style !== "string" || !Array.isArray(raw.items)) return null;
  const vistos = new Set();
  const items = [];
  for (const item of raw.items.slice(0, 200)) {
    if (!item || !Number.isInteger(item.index) || item.index < 1 || vistos.has(item.index)) continue;
    const image = texto(item.image, 3000);
    const video = texto(item.video, 6000);
    if (!image || !video) continue;
    vistos.add(item.index);
    items.push({ index: item.index, image, video, summary: item.summary && typeof item.summary === "object" ? item.summary : null, marks: Array.isArray(item.marks) ? item.marks.slice(0, 12) : [] });
  }
  return items.length ? { revision: raw.revision, lang: raw.lang, style: raw.style.slice(0, 16), items } : null;
}

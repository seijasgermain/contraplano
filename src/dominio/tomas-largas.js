// Tomas largas en el presupuesto: cuántos videos de MAGI-2 y cuántos segundos se pagan si los cortes del mismo lugar y
// personajes se animan juntos. Diseño del 17-dic-2026 (lienzo «Ahorrar en el video con tomas largas»): tomas de 10 s
// como máximo, hasta 6 planos, y los cortes con lipsync en tomas aparte (así su lipsync solo paga segundos de boca).
// Los mismos tiempos que usa la ventana de las tomas al armarlas (app.js, bloque «Tomas largas»). Sin DOM.

/** Límites de una toma: segundos de MAGI-2, margen a cada lado entre planos y planos por toma. */
export const TOMA = Object.freeze({ min: 4, max: 10, margen: 0.3, planos: 6 });

/** Segundos enteros que se piden a MAGI-2 por una toma con estos cortes (o por un corte solo). */
export function segundosDeToma(duraciones) {
  const n = duraciones.length;
  const crudo = duraciones.reduce((a, b) => a + b, 0) + 2 * TOMA.margen * Math.max(0, n - 1);
  return Math.max(TOMA.min, Math.ceil(crudo - 1e-3));
}

/** ¿Cabe en una toma? (Hasta 6 planos y 10 s.) */
export const cabeEnToma = (duraciones) => duraciones.length <= TOMA.planos && segundosDeToma(duraciones) <= TOMA.max;

/**
 * Agrupa los cortes en tomas, en orden, por grupo (lugar, personajes y si llevan lipsync). Solo se juntan si la toma
 * cuesta menos que por separado. Un corte que no tiene con quién juntarse queda solo (un video, con el mínimo de 4 s).
 * @param {Array<{ n: number, d: number, lip: boolean, grupo?: string }>} cortes
 * @returns {Array<{ cortes: number[], seg: number, lip: boolean }>}
 */
export function agruparEnTomas(cortes) {
  const grupos = new Map();
  const sueltos = [];
  for (const c of cortes) {
    // Un corte que ya paga sus segundos (casi 4 s o más) no ahorra en una toma: los márgenes le suman.
    if (!c.grupo || c.d + 2 * TOMA.margen >= Math.max(TOMA.min, Math.ceil(c.d - 1e-3))) { sueltos.push(c); continue; }
    const k = c.grupo + (c.lip ? "|lip" : "");
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(c);
  }
  const out = [];
  const cerrar = (pack) => {
    const seg = segundosDeToma(pack.map((c) => c.d));
    const separado = pack.reduce((a, c) => a + Math.max(TOMA.min, Math.ceil(c.d - 1e-3)), 0);
    if (pack.length >= 2 && seg < separado) out.push({ cortes: pack.map((c) => c.n), seg, lip: pack[0].lip });
    else for (const c of pack) sueltos.push(c);
  };
  for (const lista of grupos.values()) {
    let pack = [];
    for (const c of lista) {
      if (pack.length && !cabeEnToma([...pack, c].map((x) => x.d))) { cerrar(pack); pack = []; }
      pack.push(c);
    }
    cerrar(pack);
  }
  for (const c of sueltos) out.push({ cortes: [c.n], seg: Math.max(TOMA.min, Math.ceil(c.d - 1e-3)), lip: c.lip });
  return out.sort((a, b) => a.cortes[0] - b.cortes[0]);
}

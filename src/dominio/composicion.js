// Adaptar a tu canción la composición de un videoclip de referencia, sin IA y con una regla fija:
// cada sección tuya toma la sección del mismo tipo en la referencia (tu coro sigue a su coro), copia su secuencia
// de cortes contada en beats y la pasa a segundos con tu BPM. Si tu sección es más larga la secuencia se repite;
// si es más corta, se corta. El último corte se ajusta para que la sección dure exactamente lo que dura.
// Reglas puras, sin DOM: se prueban en tests/unitarias/composicion.test.js.
import { SONG_SECTIONS, beatsOf, sectionType } from "./secciones.js";
import { plain } from "./texto.js";

/** Un corte más corto que esto al final de una sección se une al anterior (no se puede filmar ni montar bien). */
export const MIN_CUT = 0.4;
export const MAX_COMPOSED_CUTS = 180;
const round1 = (value) => Math.round(value * 10) / 10;

// Parecido entre tipos cuando la referencia no tiene el mismo: primero con voz o sin voz como la tuya.
const NEIGHBOURS = {
  intro: ["instrumental", "verso", "final"], verso: ["precoro", "puente", "coro"], precoro: ["verso", "coro", "puente"],
  coro: ["precoro", "verso", "puente"], puente: ["verso", "precoro", "coro"], instrumental: ["intro", "final", "puente"], final: ["intro", "instrumental", "coro"],
};

/** Las secciones de la referencia, agrupando sus cortes por la sección que dijo Gemini. */
function refGroups(cuts) {
  const groups = new Map();
  for (const cut of cuts) {
    const type = sectionType(cut.section);
    if (!type) continue;
    if (!groups.has(type)) groups.set(type, []);
    groups.get(type).push(cut);
  }
  return groups;
}

/** De qué parte de la referencia sale cada sección tuya, y por qué si no es la del mismo tipo. */
export function pickSource(type, groups, allCuts) {
  if (type && groups.has(type)) return { cuts: groups.get(type), from: type, note: "" };
  const near = (NEIGHBOURS[type] || []).find(other => groups.has(other));
  if (near) return { cuts: groups.get(near), from: near, note: "La referencia no tiene " + (type || "esta sección") + ": usa su " + near + "." };
  return { cuts: allCuts, from: "", note: type ? "La referencia no tiene " + type + " ni una parte parecida: usa todo el video." : "Sección sin tipo: usa todo el video." };
}

/** Rejilla de beats de tu canción: el beat más cercano a t, si se sabe dónde cae el primero. */
export function snapToBeat(t, bpm, firstBeat) {
  if (!(bpm > 0) || !Number.isFinite(firstBeat)) return t;
  const period = 60 / bpm;
  return firstBeat + Math.round((t - firstBeat) / period) * period;
}

/**
 * La composición adaptada. refCuts: cortes del análisis (con section, shot, camera…); refBpm: BPM de la canción
 * del video; sections: tus secciones { start, end, type, name } con tiempos del video que vas a hacer; bpm: el tuyo.
 * firstBeat (opcional): segundo del primer beat de tu canción en esos mismos tiempos, para cortar en el beat.
 * Devuelve { cuts, sections: [{ index, type, from, note, count }] } o lanza un error si falta algo.
 */
export function adaptComposition({ refCuts, refBpm, sections, bpm, firstBeat = null }) {
  if (!(refBpm > 0)) throw new Error("Falta el BPM de la canción del video de referencia.");
  if (!(bpm > 0)) throw new Error("Falta el BPM de tu canción.");
  const usable = (refCuts || []).filter(cut => cut.duration > 0);
  if (!usable.length) throw new Error("El análisis de la referencia no tiene cortes.");
  if (!sections?.length) throw new Error("Analiza tu canción para tener sus secciones.");
  const groups = refGroups(usable);
  const cuts = [];
  const report = [];
  for (const [index, section] of sections.entries()) {
    const type = sectionType(section.type, section.name);
    const source = pickSource(type, groups, usable);
    const pattern = source.cuts.map(cut => ({ cut, beats: beatsOf(cut.duration, refBpm) }));
    const start = round1(section.start), end = round1(section.end);
    const made = [];
    // Se avanza con el tiempo exacto (sin acumular redondeos) y cada borde se redondea a décimas al guardarlo.
    let exact = start, t = start;
    for (let step = 0; t < end - 0.05 && cuts.length + made.length < MAX_COMPOSED_CUTS; step++) {
      const { cut, beats } = pattern[step % pattern.length];
      exact += beats * 60 / bpm;
      // El corte cae en el beat de tu canción (si se sabe dónde cae el primero), sin salirse de la sección.
      const snapped = snapToBeat(exact, bpm, firstBeat);
      if (snapped > t + 0.15 && snapped < end) exact = snapped;
      let next = round1(exact);
      if (next <= t) next = round1(t + 0.1);
      // Lo que sobra al final: si es muy poco se une a este corte, y si se pasa, este corte termina en la sección.
      if (end - next < MIN_CUT || next >= end) next = end;
      made.push({ ref: cut, beats, start: t, end: next });
      t = next;
    }
    for (const item of made) {
      const duration = round1(item.end - item.start);
      cuts.push({
        index: cuts.length + 1, chapter: index, sectionType: type, start: item.start, end: item.end, duration,
        beats: Math.round(duration * bpm / 60 * 2) / 2,
        refIndex: usable.indexOf(item.ref) + 1, refStart: item.ref.start,
        shot: plain(item.ref.shot), camera: plain(item.ref.camera), angle: item.ref.angle || "", position: item.ref.position || "", height: item.ref.height || "",
        focus: plain(item.ref.focus), sings: item.ref.sings || "", transition: item.ref.transition || "", refAction: plain(item.ref.action),
      });
    }
    report.push({ index, type, name: plain(section.name), from: source.from, note: source.note, count: made.length });
  }
  return { cuts, sections: report };
}

/** Una composición guardada en el proyecto, sin confiar en ella. Devuelve null si no sirve. */
export function cleanComposition(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.cuts) || !raw.cuts.length) return null;
  const text = (value, max = 200) => plain(value).slice(0, max);
  const cuts = raw.cuts.slice(0, MAX_COMPOSED_CUTS).map((cut, i) => {
    const start = Number(cut?.start), end = Number(cut?.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || !Number.isInteger(cut.chapter) || cut.chapter < 0) return null;
    return {
      index: i + 1, chapter: cut.chapter, sectionType: SONG_SECTIONS.includes(cut.sectionType) ? cut.sectionType : "",
      start: round1(start), end: round1(end), duration: round1(end - start), beats: Number(cut.beats) > 0 ? Number(cut.beats) : 0,
      refIndex: Number.isInteger(cut.refIndex) ? cut.refIndex : 0, refStart: Number.isFinite(Number(cut.refStart)) ? Number(cut.refStart) : 0,
      shot: text(cut.shot), camera: text(cut.camera), angle: text(cut.angle, 40), position: text(cut.position, 40), height: text(cut.height, 40),
      focus: text(cut.focus, 120), sings: ["sí", "no", "no se distingue"].includes(cut.sings) ? cut.sings : "", transition: text(cut.transition, 40),
      refAction: text(cut.refAction, 600), note: text(cut.note, 600),
    };
  });
  if (cuts.some(cut => !cut)) return null;
  const source = raw.source && typeof raw.source === "object" ? raw.source : {};
  return {
    source: { title: text(source.title, 160), url: text(source.url, 2000), bpm: Number(source.bpm) > 0 ? Number(source.bpm) : 0 },
    bpm: Number(raw.bpm) > 0 ? Number(raw.bpm) : 0,
    key: text(raw.key, 400),
    follow: raw.follow !== false,
    sections: (Array.isArray(raw.sections) ? raw.sections : []).slice(0, 12).map(item => ({ index: Number(item?.index) || 0, type: text(item?.type, 20), name: text(item?.name, 80), from: text(item?.from, 20), note: text(item?.note, 200), count: Number(item?.count) || 0 })),
    cuts,
  };
}

/** Clave de las secciones y del BPM: si cambian, la composición quedó desactualizada. */
export function compositionKey(sections, bpm) {
  return [bpm, ...(sections || []).map(section => section.start + "-" + section.end)].join("|");
}

/** Lo que se manda a la IA al proponer el guion con «Seguir esta composición». */
export function compositionPayload(composition) {
  return composition.cuts.map(cut => ({
    corte: cut.index, escena: cut.chapter, segundos: cut.duration, plano: cut.shot, camara: cut.camera,
    angulo: cut.angle || undefined, posicion: cut.position || undefined, altura: cut.height || undefined, enfoca: cut.focus || undefined,
    canta: cut.sings || undefined, enLaReferencia: cut.refAction || undefined, nota: cut.note || undefined,
  }));
}

/**
 * La propuesta de la IA con la estructura de la composición: mismo número de cortes, escena, duración, plano y cámara,
 * y lipsync donde canta. De la IA se toma lo que se ve (acción, personajes, vestuario, escenario y sus códigos).
 */
export function applyComposition(raw, composition) {
  const byChapter = new Map();
  for (const cut of Array.isArray(raw?.cuts) ? raw.cuts : []) {
    if (!byChapter.has(cut?.chapter)) byChapter.set(cut?.chapter, []);
    byChapter.get(cut.chapter).push(cut);
  }
  const used = new Map();
  const cuts = composition.cuts.map(target => {
    const pool = byChapter.get(target.chapter) || [];
    const position = used.get(target.chapter) || 0;
    used.set(target.chapter, position + 1);
    const ai = pool[position] || pool[pool.length - 1] || {};
    const camera = [target.camera, [target.angle, target.position, target.height && "altura " + target.height].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
    const sings = target.sings === "sí";
    return {
      ...ai, chapter: target.chapter, duration: target.duration, shot: target.shot || ai.shot, camera: camera || ai.camera,
      action: plain(ai.action) || (target.refAction ? "Como en la referencia: " + target.refAction : "Acción por definir"),
      lipsync: sings, ...(sings ? { lipsyncByHand: true } : {}),
    };
  });
  return { ...raw, cuts };
}

/**
 * Dónde cae el primer beat: el desfase (en segundos, menor que un beat) cuya rejilla de beats junta más golpes
 * en la envolvente de golpes (onsets) de la canción. Devuelve null si no hay golpes.
 */
export function beatPhase(envelope, fps, bpm) {
  if (!envelope?.length || !(fps > 0) || !(bpm > 0)) return null;
  const period = fps * 60 / bpm;
  const steps = Math.max(1, Math.round(period));
  let best = null;
  for (let step = 0; step < steps; step++) {
    const offset = step * period / steps;
    let sum = 0;
    for (let at = offset; at < envelope.length - 1; at += period) {
      const i = Math.floor(at), frac = at - i;
      sum += envelope[i] * (1 - frac) + envelope[i + 1] * frac;
    }
    if (!best || sum > best.sum) best = { offset, sum };
  }
  return best && best.sum > 0 ? Math.round(best.offset / fps * 1000) / 1000 : null;
}

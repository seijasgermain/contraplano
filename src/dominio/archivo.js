// El archivo del proyecto: proyecto vacío y lectura segura de un proyecto guardado.
// Sacado de app.js sin cambiar el código (Etapa 4). Sin DOM ni estado: se prueba en tests/unitarias.
import { emptyArtist, emptyAudio, emptyMusic, emptyRefs, emptyStyle, isoDate, normalizeFormat, restoreAiUsage, restoreArtist, restoreAudio, restoreCutPins, restoreCutTimes, restoreHistory, restoreMusic, restorePromptLog, restoreRefs, restoreStyle, validatePlan, validateReference } from "./proyecto.js";
import { normalizeMusicAnalysis, validMusicDuration } from "./audio.js";
import { restoreReferenceExtras } from "./analisis.js";
import { restaurarFinal } from "./exportar.js";
import { restaurarEstado } from "./estado-proyecto.js";
import { restaurarPresupuesto } from "./presupuesto.js";
import { restaurarAvance, restaurarTrabajo } from "./prompts-avance.js";

export const MODEL_ID = /^[A-Za-z0-9._-]{1,80}$/;

export const DURATIONS = [60, 300, 480, 600];

export const FORMATS = ["16:9", "9:16"];

export const validFolderName = (name) => typeof name === "string" && name.length > 0 && name.length <= 255 &&
  name !== "." && name !== ".." && !name.includes("/") && !name.includes("\\") && !name.includes("\0");

export const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(byte => byte.toString(16).padStart(2, "0")).join("");

export const emptyProject = () => ({
  version: 1, id: newId(), name: "", url: "", story: "", referenceDraft: "", duration: 60, format: "16:9",
  reference: null, plan: null, approved: false, prompts: null, demo: false, revision: 0, revisionNotes: "",
  folder: "", updated: isoDate(), kind: "narrative", music: emptyMusic(), promptLog: {}, history: [], aiUsage: [], audio: emptyAudio(), promptLang: "en", style: emptyStyle(), artist: emptyArtist(), promptStyle: "", promptModel: "", promptProgress: null, promptJob: null, refs: emptyRefs(), cutTimes: null, cutPins: null, takes: null, final: restaurarFinal(null), estado: "activo",
  // Presupuesto de IA: margen elegido y la aprobación explícita (monto, fecha y huella).
  budget: restaurarPresupuesto(null),
});

// Lee un proyecto guardado sin confiar en él. Los prompts y las tomas largas los restaura quien los conoce (se pasan como piezas).
const copiaCruda = (valor) => (valor && typeof valor === "object" ? JSON.parse(JSON.stringify(valor)) : null);

export function readProject(file, { prompts: leerPrompts, tomas: leerTomas = null }) {
  if (file && typeof file === "object") {
    file.format = normalizeFormat(file.format);
    if (file.plan && typeof file.plan === "object") file.plan.format = normalizeFormat(file.plan.format);
  }
  if (!file || file.version !== 1 || !/^[0-9a-f]{16}$/.test(file.id) ||
      !DURATIONS.includes(file.duration) || !FORMATS.includes(file.format)) {
    throw new Error("Este archivo no es un proyecto de Contraplano.");
  }
  const project = emptyProject();
  for (const key of ["id", "name", "url", "story", "referenceDraft", "updated", "revisionNotes"]) {
    if (typeof file[key] === "string") project[key] = file[key];
  }
  project.duration = file.duration;
  project.format = file.format;
  project.kind = file.kind === "music" ? "music" : "narrative";
  project.music = restoreMusic(file.music);
  project.revision = Number.isInteger(file.revision) && file.revision >= 0 ? file.revision : 0;
  if (validFolderName(file.folder)) project.folder = file.folder;
  if (file.reference?.kind === "analysis") {
    project.reference = {
      kind: "analysis", url: String(file.reference.url || ""), data: validateReference(file.reference.data),
    };
  } else if (file.reference?.kind === "imported" && typeof file.reference.text === "string" && file.reference.text.trim()) {
    project.reference = { kind: "imported", text: file.reference.text.slice(0, 200000) };
  }
  // Análisis completo, de qué ficha de la biblioteca viene y qué partes se toman (dominio/analisis.js).
  if (project.reference) Object.assign(project.reference, restoreReferenceExtras(file.reference));
  if (file.plan) {
    const timing = file.plan.music && validMusicDuration(file.plan.duration) ?
      normalizeMusicAnalysis(file.plan.music, file.plan.duration) : null;
    const savedClip = file.plan.music?.clip;
    if (timing && savedClip && Number.isFinite(savedClip.start) && Number.isFinite(savedClip.end) && savedClip.start >= 0 && savedClip.end > savedClip.start) {
      timing.clip = { start: Math.round(savedClip.start * 10) / 10, end: Math.round(savedClip.end * 10) / 10 };
    }
    if ((!timing && (file.plan.music || !DURATIONS.includes(file.plan.duration))) || !FORMATS.includes(file.plan.format)) throw new Error("El proyecto contiene una duración o formato incorrectos.");
    const plan = validatePlan(file.plan, file.plan.duration, file.plan.format, file.plan.revision, timing);
    project.plan = plan;
    project.approved = file.approved === true;
    if (file.prompts && project.approved) project.prompts = leerPrompts(file.prompts, plan);
    project.cutTimes = restoreCutTimes(file.cutTimes, plan);
    project.cutPins = restoreCutPins(file.cutPins, plan);
    // Tomas largas: varios cortes animados en un solo video.
    // Sin el lector de tomas (todavía no cargó), se guardan tal como llegaron: descartarlas aquí las borraba
    // del borrador y de Drive al recargar la app (15-dic-2026).
    project.takes = leerTomas ? leerTomas(file.takes, plan) : copiaCruda(file.takes);
  }
  project.promptLang = file.promptLang === "es" ? "es" : "en";
  project.style = restoreStyle(file.style);
  project.artist = restoreArtist(file.artist);
  project.promptStyle = typeof file.promptStyle === "string" ? file.promptStyle.slice(0, 16) : "";
  project.promptModel = typeof file.promptModel === "string" && MODEL_ID.test(file.promptModel) ? file.promptModel : "";
  // Lotes de prompts ya escritos de una escritura que no terminó (dominio/prompts-avance.js).
  project.promptProgress = project.plan ? restaurarAvance(file.promptProgress) : null;
  // Prompts que se están escribiendo en la nube: la app sigue su avance al abrir el proyecto.
  project.promptJob = project.plan ? restaurarTrabajo(file.promptJob) : null;
  project.demo = file.demo === true;
  project.promptLog = restorePromptLog(file.promptLog);
  project.history = restoreHistory(file.history);
  project.aiUsage = restoreAiUsage(file.aiUsage);
  project.audio = restoreAudio(file.audio);
  project.refs = restoreRefs(file.refs);
  project.final = restaurarFinal(file.final);
  project.estado = restaurarEstado(file.estado);
  project.budget = restaurarPresupuesto(file.budget);
  return project;
}

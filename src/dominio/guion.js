// Guion para leer fuera de la app (guion.md y botón «Descargar guion» del paso Guion).
// Función pura: recibe el proyecto y lo que la app ya resolvió (looks por corte, estado de cada prompt) y no
// inventa nada. Los tiempos son los mismos de los cortes; no se redondean más allá de la décima.
import { AUDIO_LANGS } from "./audio.js";
import { EMOCIONES } from "./dialogo.js";
import { MODOS_MUSICA, MUSICA_CORTE, SENTIMIENTOS, modoMusica } from "./musica.js";
import { NARRACIONES, modoNarracion } from "./voz-en-off.js";
import { rangeOf, sec, timecode } from "./tiempo.js";

const PROMPT_MARK = { used: "Usado", stale: "Cambió después de usarlo", copied: "Copiado", pending: "Pendiente" };

/**
 * @param {object} project el proyecto guardado (state o una copia)
 * @param {{
 *   audio?: boolean,      // música, narración, diálogo y efectos por corte
 *   prompts?: boolean,    // prompts de imagen y video con su estado
 *   fichas?: Record<number, { personajes: { nombre: string, codigo?: string, look: string }[], escenario?: string }> | null,
 *   prompt?: (cut: object, kind: "image" | "animation") => { texto: string, estado: string } | null,
 * }} [o]
 * @returns {string} Markdown
 */
export function guionMarkdown(project, o = {}) {
  const plan = project.plan;
  const style = project.style || {};
  const clip = plan.music?.clip?.start || 0;
  const songRange = (cut) => timecode(cut.start + clip) + "–" + timecode(cut.end + clip);
  const current = plan.revision === project.revision;
  const audio = o.audio && project.audio?.plan ? project.audio : null;
  const audioCurrent = audio && audio.plan.revision === plan.revision;
  const castName = (id) => plan.cast.find(person => person.id === id)?.name || id;

  const head = [
    "Proyecto · " + (String(project.name || "").trim() || "Proyecto sin título"),
    "Duración · " + timecode(plan.duration) + " · " + plan.cuts.length + (plan.cuts.length === 1 ? " corte" : " cortes"),
    "Formato · " + plan.format,
    plan.music?.bpm && "Tempo · " + plan.music.bpm + " BPM",
    plan.music?.clip && "Fragmento · " + timecode(plan.music.clip.start) + "–" + timecode(plan.music.clip.end) + " de la canción",
    !current ? "Estado · Propuesta anterior. El proyecto cambió después y hay que generar una nueva." :
      "Estado · " + (project.approved ? "Aprobada" : "En revisión"),
  ].filter(Boolean).map(line => "- " + line).join("\n");
  const sections = ["# " + plan.title, head];

  const look = [
    style.visual && "Estilo · " + (style.visual === "Otro" && style.other ? style.other : style.visual),
    style.tones?.length && "Tono · " + style.tones.join(", "),
    style.palette && "Paleta · " + style.palette,
    style.era && "Época · " + style.era,
    style.refs && "Referencias · " + style.refs,
    style.avoid && "Evitar · " + style.avoid,
  ].filter(Boolean);
  if (look.length) sections.push("## Estilo\n" + look.map(line => "- " + line).join("\n"));
  sections.push("## Sinopsis\n" + plan.summary, "## Dirección visual\n" + plan.visual);
  if (plan.cast.length) sections.push("## Personajes y vestuario\n" +
    plan.cast.map(person => "- " + [person.name + " (" + person.id + ")", person.look, person.measures && "Estatura " + person.measures, person.wardrobe].filter(Boolean).join(" · ")).join("\n"));
  if (plan.locations.length) sections.push("## Escenarios\n" +
    plan.locations.map(place => "- " + [place.name + " (" + place.id + ")", place.description, place.measures && "Medidas " + place.measures].filter(Boolean).join(" · ")).join("\n"));

  if (audio) {
    const lines = [];
    if (!audioCurrent) lines.push("El guion cambió después de preparar el audio: estos textos son de la versión anterior.");
    lines.push("Música · " + MODOS_MUSICA[modoMusica(audio.plan.musicMode)]);
    if (audio.plan.soundtrack) lines.push("Música de fondo · " + audio.plan.soundtrack);
    const narr = modoNarracion(audio.narration);
    lines.push("Narración · " + NARRACIONES[narr]);
    sections.push("## Audio\n" + lines.map(line => "- " + line).join("\n"));
    if (narr === "continuous") for (const lang of Object.keys(AUDIO_LANGS)) {
      const parrafos = (audio.voiceover?.[lang] || []).filter(p => p.text.trim());
      if (parrafos.length && audio.langs?.[lang]?.mode !== "off") sections.push("## Voz en off en " + AUDIO_LANGS[lang].name.toLowerCase() + "\n" +
        parrafos.map(p => "[" + timecode(p.at) + "] " + p.text.trim()).join("\n\n"));
    }
  }

  for (const [index, chapter] of plan.chapters.entries()) {
    const cuts = plan.cuts.filter(cut => cut.chapter === index);
    sections.push("## Escena " + (index + 1) + " · " + chapter.title + " · " + timecode(cuts[0].start) + "–" + timecode(cuts.at(-1).end) +
      "\n" + chapter.story + (chapter.audio ? "\nAudio · " + chapter.audio : ""));
    for (const cut of cuts) {
      const fichas = o.fichas?.[cut.index];
      const people = fichas ? fichas.personajes.map(p => p.nombre + (p.codigo ? " (" + p.codigo + ")" : "") + " · look " + (p.look || "sin elegir")) :
        (cut.castIds || []).map((id, pos) => castName(id) + " (" + id + ")" + (cut.castLooks?.[pos] ? " · look " + cut.castLooks[pos] : ""));
      const place = fichas ? fichas.escenario : plan.locations.find(item => item.id === cut.locationId)?.name;
      const rows = [
        "### Corte " + cut.index + " · " + rangeOf(cut) + " · " + cut.shot + (cut.lipsync ? " · LIPSYNC" : ""),
        "**Duración** · " + sec(cut.duration),
        "**Acción** · " + cut.action,
        "**Movimiento de cámara** · " + cut.camera,
        "**Velocidad** · " + cut.speed,
        cut.cast && "**Personajes** · " + cut.cast,
        people.length && "**Looks** · " + people.join("; "),
        cut.wardrobe && "**Vestuario** · " + cut.wardrobe,
        (cut.location || place) && "**Escenario** · " + [cut.location, place && place !== cut.location && "ficha " + place].filter(Boolean).join(" · "),
        cut.dialogue && "**Diálogo** · " + cut.dialogue,
        plan.music && cut.lipsync && "**Voz para lipsync** · " + songRange(cut) + " en la canción",
      ];
      if (audio) {
        const item = audio.plan.cuts.find(entry => entry.index === cut.index);
        if (modoMusica(audio.plan.musicMode) === "cut" && item?.music) rows.push("**Música** · " + MUSICA_CORTE[item.music] + (item.musicPrompt && item.music === "new" ? " · " + item.musicPrompt : ""));
        if (item?.mood) rows.push("**Sentimiento** · " + SENTIMIENTOS[item.mood][0]);
        if (modoNarracion(audio.narration) === "cut") for (const lang of Object.keys(AUDIO_LANGS)) {
          if (item?.[lang]?.trim() && audio.langs?.[lang]?.mode !== "off") rows.push("**Narración (" + AUDIO_LANGS[lang].short + ")** · " + item[lang].trim());
        }
        for (const line of audio.lines?.[String(cut.index)] || []) {
          if (line.text.trim()) rows.push("**Línea** · " + (line.who ? castName(line.who) : "Sin asignar") + (EMOCIONES[line.how?.emocion] ? " (" + EMOCIONES[line.how.emocion].es.toLowerCase() + ")" : "") + ": " + line.text.trim());
        }
        if (item?.sfx) rows.push("**Efectos** · " + item.sfx + (item.loop ? " (en bucle)" : ""));
      }
      if (o.prompts && o.prompt) for (const [kind, label] of [["image", "Prompt de imagen"], ["animation", "Prompt de video"]]) {
        const p = o.prompt(cut, kind);
        if (p?.texto) rows.push("\n**" + label + "** · " + (PROMPT_MARK[p.estado] || PROMPT_MARK.pending) + "\n\n" + p.texto.trim());
      }
      // Cada dato en su línea (lista), para que se lea igual en cualquier visor de Markdown.
      sections.push(rows.filter(Boolean).map((row, i) => i === 0 || row.startsWith("\n") ? row : "- " + row).join("\n"));
    }
  }
  return sections.join("\n\n") + "\n";
}

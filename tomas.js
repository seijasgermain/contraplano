/* Contraplano · Tomas largas: varios cortes en una sola generación de MAGI-2.
   MAGI-2 cobra por segundo y pide 4 s como mínimo. Una toma junta cortes del mismo lugar, personaje y look (seguidos o
   no, como cuando se filman juntas todas las escenas de un lugar) en un solo video de 4 a 30 s con un plano por corte y
   cortes secos entre planos. Al terminar, la app busca dónde cambió cada plano y guarda cada corte exacto
   (corte-NN.mp4), además de la toma entera (toma-03-05-07.mp4). El lipsync puede hacerse sobre toda la toma.
   Va aparte del archivo principal y solo se usa si se arma una toma: sin tomas, todo funciona como antes.
   Usa funciones del archivo principal (state, cutRefs, waveRun, saveGeneratedFile…) en el momento de llamarlas. */
(function () {
  "use strict";

  const MAX = 30, MIN = 4, MARGIN = 0.3, MAX_SHOTS = 6;
  const I2V = "/api/v3/sand-ai/magi-2/image-to-video";
  const R2V = "/api/v3/sand-ai/magi-2/reference-to-video";
  const REMOTE_HOURS = 20;
  const ui = { view: null, status: {}, busy: {}, blobs: new Map(), audio: new Map(), lipModel: "sync3", lipRes: "orig", lipLang: "", hooked: false };
  const round3 = (value) => Math.round(value * 1000) / 1000;
  const price = () => WAVE_VIDEO_MODELS.magi.prices["1080p"];
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  // ---------- Datos ----------
  // state.takes = { key: planKey(), list: [{ id, cuts: [3, 5, 7], mode: "image" | "refs", runs, prompt?, promptFor?, video?, lip? }] }.
  // La clave es la de la propuesta: si se rehace la propuesta, las tomas se olvidan (los archivos generados se quedan).
  function restore(raw, plan) {
    if (!plan || !raw || typeof raw !== "object" || raw.key !== planKey(plan) || !Array.isArray(raw.list)) return null;
    const used = new Set(), list = [];
    for (const item of raw.list.slice(0, 60)) {
      if (!item || typeof item !== "object" || !/^t\d{1,5}$/.test(item.id || "") || list.some(take => take.id === item.id)) continue;
      const cuts = [...new Set((Array.isArray(item.cuts) ? item.cuts : []).filter(index => Number.isInteger(index) && index >= 1 && index <= plan.cuts.length && !used.has(index)))].sort((a, b) => a - b);
      if (cuts.length < 2) continue;
      cuts.forEach(index => used.add(index));
      const take = { id: item.id, cuts, mode: item.mode === "refs" ? "refs" : "image", runs: Number.isInteger(item.runs) && item.runs > 0 ? Math.min(item.runs, 999) : 0 };
      if (typeof item.prompt === "string" && item.prompt.trim()) {
        take.prompt = item.prompt.slice(0, 15000);
        take.promptFor = typeof item.promptFor === "string" ? item.promptFor.slice(0, 40) : "";
      }
      const video = restoreVideo(item.video);
      if (video) take.video = video;
      const lip = restoreVideo(item.lip);
      if (lip) take.lip = lip;
      list.push(take);
    }
    return list.length ? { key: raw.key, list } : null;
  }

  function restoreVideo(raw) {
    if (!raw || typeof raw !== "object" || typeof raw.file !== "string" || !raw.file || !isDateText(raw.at)) return null;
    const time = (value) => Number.isFinite(value) && value >= 0 && value <= 60;
    const out = { file: raw.file.slice(0, 200), at: raw.at, model: plain(raw.model).slice(0, 60) };
    if (typeof raw.base === "string" && /^[\w.-]{1,120}$/.test(raw.base)) out.base = raw.base;
    if (DRIVE_FILE_ID.test(raw.drive || "")) out.drive = raw.drive;
    if (time(raw.dur)) out.dur = raw.dur;
    if (typeof raw.sig === "string") out.sig = raw.sig.slice(0, 40);
    if (typeof raw.remote === "string" && /^https:\/\//.test(raw.remote) && isDateText(raw.remoteAt)) { out.remote = raw.remote.slice(0, 1000); out.remoteAt = raw.remoteAt; }
    if (Array.isArray(raw.bounds) && raw.bounds.length <= MAX_SHOTS + 1 && raw.bounds.every(time)) out.bounds = raw.bounds.slice();
    if (Array.isArray(raw.pieces)) out.pieces = raw.pieces.filter(piece => piece && Number.isInteger(piece.cut) && time(piece.start) && time(piece.length)).slice(0, MAX_SHOTS)
      .map(piece => ({ cut: piece.cut, start: piece.start, length: piece.length, ...(typeof piece.file === "string" ? { file: piece.file.slice(0, 200) } : {}), ...(piece.short ? { short: true } : {}) }));
    if (Array.isArray(raw.notes)) out.notes = raw.notes.filter(note => typeof note === "string").slice(0, 12).map(note => note.slice(0, 400));
    return out;
  }

  const takesNow = () => state?.plan && state.takes && state.takes.key === planKey() && Array.isArray(state.takes.list) ? state.takes.list : [];
  const takeById = (id) => takesNow().find(take => take.id === id) || null;
  const takeOfCut = (index) => takesNow().find(take => take.cuts.includes(index)) || null;
  const takeName = (take) => "Toma " + (takesNow().indexOf(take) + 1);
  const takeBase = (take) => "toma-" + take.cuts.map(pad2).join("-");

  function saveTakes(list) {
    state.takes = list.length ? { key: planKey(), list } : null;
    keepDraft();
  }

  function cutsWord(list) {
    const names = list.map(pad2);
    return names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " y " + names.at(-1);
  }

  // ---------- Tiempos de la toma ----------
  // Cada corte es un plano. Entre planos hay un margen a cada lado (0,3 s o más): MAGI-2 no corta exacto en el segundo
  // pedido, y el margen deja espacio para guardar el tramo exacto del corte dentro de su plano. La toma dura los segundos
  // enteros que alcanzan (mínimo 4); lo que sobra agranda los márgenes y el final.
  function layout(indices) {
    const cuts = indices.map(planCutOf).filter(Boolean);
    const n = cuts.length;
    const length = cuts.map(cutSpan);
    const used = round3(length.reduce((sum, value) => sum + value, 0));
    const raw = used + 2 * MARGIN * Math.max(0, n - 1);
    const over = raw > MAX + 1e-6;
    const total = Math.min(MAX, Math.max(MIN, Math.ceil(raw - 1e-3)));
    const left = Math.max(0, total - raw);
    const extra = n > 1 ? Math.min(0.3, left / (2 * (n - 1))) : 0;
    const side = MARGIN + extra;
    const tail = Math.max(0, left - extra * 2 * Math.max(0, n - 1));
    let at = 0;
    const shots = cuts.map((cut, i) => {
      const pre = i ? side : 0, post = i < n - 1 ? side : tail;
      const shot = { cut: cut.index, d: length[i], pre: round3(pre), post: round3(post), a: round3(at), from: round3(at + pre), to: round3(at + pre + length[i]) };
      at += pre + length[i] + post;
      shot.b = round3(at);
      return shot;
    });
    return { shots, used, raw, total, over, n };
  }

  const layoutSig = (plan) => hashText(plan.shots.map(shot => shot.cut + ":" + shot.d).join("|") + "|" + plan.total);

  // Segundos que se pagarían animando cada corte por separado (MAGI-2: 4 s como mínimo, segundos enteros).
  function savings(indices) {
    const separate = indices.map(planCutOf).filter(Boolean).reduce((sum, cut) => sum + Math.max(MIN, Math.ceil(cutSpan(cut) - 0.001)), 0);
    return { separate, take: layout(indices).total };
  }

  // ---------- Qué cortes se pueden juntar ----------
  // Mismo escenario y mismas personas con el mismo look. Un corte con un look sin elegir no se propone.
  function groupOf(cut) {
    const refs = cutRefs(cut);
    if (refs.chars.some(entry => entry.unknownLook)) return null;
    const place = refs.location?.id || "";
    const people = refs.chars.map(entry => entry.item.id + ":" + (entry.look?.id || "")).sort().join(",");
    return place || people ? place + "|" + people : null;
  }

  function groupText(cut) {
    const refs = cutRefs(cut);
    const people = refs.chars.map(entry => entry.item.name + (entry.item.looks.length > 1 && entry.look ? " (" + entry.look.name + ")" : "")).join(", ");
    return [people, refs.location?.name].filter(Boolean).join(" · ");
  }

  const hasVideo = (index) => generatedFiles(index, "animation").length > 0;

  // Propuestas: por grupo, en orden, hasta 30 s y 6 planos por toma. No se proponen cortes que ya tienen video
  // (se pueden agregar a mano) ni los que ya están en una toma. Cada propuesta dice cuántos segundos ahorra (save):
  // con cortes de 4 s o más, los márgenes entre planos pueden hacer que la toma cueste más que por separado.
  function suggestions() {
    if (!state?.plan) return [];
    const taken = new Set(takesNow().flatMap(take => take.cuts));
    const groups = new Map();
    for (const cut of state.plan.cuts) {
      if (taken.has(cut.index) || hasVideo(cut.index)) continue;
      const key = groupOf(cut);
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(cut.index);
    }
    const out = [];
    for (const [key, list] of groups) {
      let pack = [];
      const close = () => {
        if (pack.length >= 2) { const value = savings(pack); out.push({ key, cuts: pack, save: value.separate - value.take }); }
        pack = [];
      };
      for (const index of list) {
        if (pack.length >= MAX_SHOTS || layout([...pack, index]).over) close();
        pack.push(index);
      }
      close();
    }
    return out.sort((a, b) => a.cuts[0] - b.cuts[0]);
  }

  // ---------- Prompt de la toma ----------
  function cutTexts(cut) {
    const written = state.prompts?.[cut.index - 1];
    if (written?.ai) return { image: written.image, video: written.animation };
    return { image: [cut.shot, cut.location].filter(Boolean).join(". "), video: [cut.action, cut.camera].filter(Boolean).join(". ") };
  }

  function shortText(text, max) {
    const flat = String(text || "").replace(/\s+/g, " ").trim();
    if (flat.length <= max) return flat;
    const part = flat.slice(0, max);
    const end = Math.max(part.lastIndexOf(". "), part.lastIndexOf("; "));
    return end > max * 0.4 ? part.slice(0, end + 1) : part.replace(/\s+\S*$/, "") + "…";
  }

  function autoPrompt(mode, plan) {
    const en = state.promptLang !== "es";
    const num = (value) => { const text = String(Math.round(value * 10) / 10); return en ? text : text.replace(".", ","); };
    const join = (list) => list.length < 2 ? list.join("") : list.slice(0, -1).join(", ") + (en ? " and " : " y ") + list.at(-1);
    const n = plan.shots.length;
    const times = join(plan.shots.slice(0, -1).map(shot => num(shot.b)));
    const refs = mode === "refs";
    const lines = [en ?
      "One continuous " + plan.total + "-second video made of " + n + " shots joined by hard cuts at " + times + " seconds. Hard cuts only: no fades, no dissolves, no transitions and no text on screen." :
      "Un solo video continuo de " + plan.total + " segundos con " + n + " planos unidos por cortes secos en los segundos " + times + ". Solo cortes secos: sin fundidos, sin transiciones y sin texto en pantalla."];
    lines.push(refs ? (en ?
      "Image 1 to Image " + n + " show how each shot begins, in order: Shot 1 matches Image 1, Shot 2 matches Image 2, and so on. Keep the same faces, hair, earrings, wardrobe and place as in those images, also in wide shots where people look small." :
      "De Image 1 a Image " + n + " se ve cómo empieza cada plano, en orden: el plano 1 corresponde a Image 1, el plano 2 a Image 2, y así. Mantén las mismas caras, cabello, aretes, vestuario y lugar de esas imágenes, también en los planos abiertos donde las personas se ven pequeñas.") : (en ?
      "Shot 1 starts exactly on the first frame. The same people appear in every shot, in the same place and the same wardrobe: keep their faces, hair, earrings and clothes exactly as in the first frame, also in wide shots where they look small." :
      "El plano 1 empieza exactamente en el primer fotograma. En todos los planos aparecen las mismas personas, en el mismo lugar y con el mismo vestuario: mantén sus caras, cabello, aretes y ropa exactamente como en el primer fotograma, también en los planos abiertos donde se ven pequeñas."));
    lines.push("");
    plan.shots.forEach((shot, i) => {
      const cut = planCutOf(shot.cut);
      const texts = cutTexts(cut);
      const parts = [];
      if (i || refs) parts.push(shortText(texts.image, 500));
      parts.push(shortText(texts.video, 500));
      if (cut.lipsync) parts.push(en ? "Face and mouth clearly visible, performing to camera (lip sync is added later)." : "Rostro y boca bien visibles, interpretando a cámara (el lipsync se agrega después).");
      lines.push((en ? "Shot " : "Plano ") + (i + 1) + ", " + num(shot.a) + "–" + num(shot.b) + " s" + (refs ? " (Image " + (i + 1) + ")" : "") + ": " + parts.filter(Boolean).join(" "));
    });
    return lines.join("\n");
  }

  function promptOf(take) {
    const plan = layout(take.cuts);
    const auto = autoPrompt(take.mode, plan);
    const sig = hashText(auto);
    if (take.prompt) return { text: take.prompt, edited: true, stale: take.promptFor !== sig, sig, plan };
    return { text: auto, edited: false, stale: false, sig, plan };
  }

  // ---------- Entrada en la lista de prompts y línea en cada corte ----------
  function entry() {
    if (!state?.plan || !state.prompts?.length) return null;
    const list = takesNow(), all = suggestions(), offer = all.filter(item => item.save > 0);
    if (!list.length && !all.length) return null;
    const saved = offer.reduce((sum, item) => sum + item.save, 0);
    const parts = [];
    if (list.length) parts.push(list.length === 1 ? "1 toma armada" : list.length + " tomas armadas");
    if (offer.length) parts.push((offer.length === 1 ? "1 toma propuesta" : offer.length + " tomas propuestas") + " con cortes del mismo lugar, personaje y look: " + (offer.length === 1 ? "ahorra " : "ahorran ") + saved + " s de video");
    else if (!list.length) parts.push("Hay cortes del mismo lugar, personaje y look que se pueden animar juntos con una sola imagen, aunque no ahorran segundos");
    const open = action("Tomas largas", "compact", "film", () => openTakes());
    open.setAttribute("aria-label", "Tomas largas: animar varios cortes en un solo video");
    return el("div", "cutbar-entry take-entry", open, el("p", "help", parts.join(" · ") + "."));
  }

  function cutLine(cut) {
    const take = takeOfCut(cut.index);
    if (!take) return null;
    const others = take.cuts.filter(index => index !== cut.index);
    const open = action("Abrir la toma", "compact ghost", "film", () => openTakes(take.id));
    const line = el("p", "prompt-refs take-line", icon("film"), el("span", "", "Está en la " + takeName(take).toLowerCase() + " con " + (others.length === 1 ? "el corte " : "los cortes ") + cutsWord(others) +
      ": se anima junto con " + (others.length === 1 ? "ese corte" : "esos cortes") + " en un solo video. " + (take.video ? "Animada " + formatWhen(take.video.at) + "." : "Todavía sin animar.")), open);
    return line;
  }

  // ---------- Ventana de las tomas ----------
  function dialog() {
    let node = document.getElementById("takes-dialog");
    if (node) return node;
    addStyles();
    node = el("dialog", "media-gen takes-gen");
    node.id = "takes-dialog";
    node.setAttribute("aria-labelledby", "takes-heading");
    const heading = el("h2", "", "Tomas largas");
    heading.id = "takes-heading";
    const close = el("button", "button ghost icon-button", icon("close"));
    close.type = "button";
    close.setAttribute("aria-label", "Cerrar");
    close.addEventListener("click", () => node.close());
    const body = el("div", "");
    body.id = "takes-body";
    node.append(el("div", "dialog-head", heading, close), body);
    document.body.append(node);
    // Al volver de la ventana de un corte (por ejemplo, después de generar la imagen clave) se actualiza.
    document.getElementById("media-dialog")?.addEventListener("close", () => { if (node.open) render(); });
    return node;
  }

  function openTakes(id = null) {
    ui.view = id && takeById(id) ? id : null;
    const node = dialog();
    render();
    if (!node.open) node.showModal();
  }

  function render() {
    const node = document.getElementById("takes-dialog");
    if (!node) return;
    const body = node.querySelector("#takes-body");
    const scroll = node.scrollTop;
    if (!state?.plan) body.replaceChildren(el("p", "help", "Abre un proyecto con la propuesta aprobada para armar tomas."));
    else {
      const take = ui.view ? takeById(ui.view) : null;
      if (!take) ui.view = null;
      if (take) renderTake(body, take);
      else renderList(body);
    }
    drawIcons(body);
    node.scrollTop = scroll;
  }

  function setStatus(id, message, tone = "") {
    ui.status[id] = { message, tone };
    const node = document.getElementById("takes-status-" + id);
    if (node) paintStatus(node, message, tone);
  }

  function chip(index, onRemove) {
    const cut = planCutOf(index);
    const node = el("span", "take-chip", el("span", "", pad2(index) + " · " + secondsText(cutSpan(cut))));
    if (onRemove) {
      const remove = el("button", "", icon("close"));
      remove.type = "button";
      remove.setAttribute("aria-label", "Quitar el corte " + pad2(index) + " de la toma");
      remove.addEventListener("click", onRemove);
      node.append(remove);
    }
    return node;
  }

  function costLine(indices) {
    const plan = layout(indices), value = savings(indices);
    if (plan.over) return "Los cortes suman " + secondsText(plan.raw) + " con los márgenes: pasa de 30 s.";
    const diff = value.separate - plan.total;
    return secondsText(plan.used) + " de cortes en un video de " + plan.total + " s (" + usd(plan.total * price()) + ") con 1 imagen de inicio. Por separado serían " + indices.length + " videos, " + value.separate + " s (" + usd(value.separate * price()) + "), con " + indices.length + " imágenes de inicio. " +
      (diff > 0 ? "Ahorra " + diff + " s." : diff < 0 ? "Cuesta " + (-diff) + " s más por los márgenes entre planos." : "Cuesta lo mismo.");
  }

  function renderList(body) {
    const list = takesNow(), all = suggestions(), offer = all.filter(item => item.save > 0), others = all.filter(item => item.save <= 0);
    const parts = [el("p", "help", "Una toma junta varios cortes del mismo lugar, personaje y look en un solo video de MAGI-2 de 4 a 30 s, con un plano por corte. Se paga una sola vez por los segundos de la toma, sin el mínimo de 4 s por corte, y la app guarda cada corte exacto. Los cortes no tienen que ser seguidos, como cuando se filman juntas todas las escenas de un lugar. Si no armas tomas, todo sigue igual.")];
    if (list.length) {
      const section = el("section", "media-step", el("h3", "", "Tus tomas"));
      for (const take of list) {
        const open = action("Abrir", "compact", "film", () => { ui.view = take.id; render(); });
        const split = action("Separar", "compact ghost", "close", () => {
          saveTakes(takesNow().filter(item => item !== take));
          logAction("Toma separada: cortes " + cutsWord(take.cuts));
          toast("Toma separada: esos cortes vuelven a animarse uno por uno. Lo ya generado sigue guardado.");
          render();
          rerenderPrompts();
        });
        split.setAttribute("aria-label", "Separar la " + takeName(take).toLowerCase());
        section.append(el("div", "take-card",
          el("h4", "", takeName(take) + " · cortes " + cutsWord(take.cuts)),
          el("p", "help", [groupText(planCutOf(take.cuts[0])), take.video ? "Animada " + formatWhen(take.video.at) : "Sin animar"].filter(Boolean).join(" · ")),
          el("div", "take-chips", ...take.cuts.map(index => chip(index))),
          el("p", "help", costLine(take.cuts)),
          el("div", "button-row", open, split)));
      }
      parts.push(section);
    }
    const section = el("section", "media-step", el("h3", "", "Propuestas que ahorran segundos"));
    if (!offer.length) section.append(el("p", "help", others.length ? "Ninguna junta de cortes ahorra segundos: los cortes ya duran 4 s o más y los márgenes entre planos suman. Abajo están las que igual se pueden animar juntas con una sola imagen." :
      list.length ? "No quedan más cortes para juntar: los demás tienen otro lugar, otras personas u otro look, o ya tienen video." :
      "No hay cortes para juntar: cada corte tiene otro lugar, otras personas u otro look, o ya tienen video."));
    const more = el("details", "take-more");
    more.append(el("summary", "", "Otras tomas posibles (" + others.length + "): no ahorran segundos, pero usan una sola imagen de inicio"));
    for (const item of [...offer, ...others]) {
      const use = action("Usar esta toma", "compact", "check", () => {
        const all = takesNow();
        const next = Math.max(0, ...all.map(take => Number(take.id.slice(1)))) + 1;
        const take = { id: "t" + next, cuts: item.cuts.slice(), mode: "image", runs: 0 };
        saveTakes([...all, take]);
        logAction("Toma armada: cortes " + cutsWord(take.cuts));
        ui.view = take.id;
        render();
        rerenderPrompts();
      });
      use.setAttribute("aria-label", "Usar la toma con los cortes " + cutsWord(item.cuts));
      (item.save > 0 ? section : more).append(el("div", "take-card",
        el("h4", "", "Cortes " + cutsWord(item.cuts)),
        el("p", "help", groupText(planCutOf(item.cuts[0]))),
        el("div", "take-chips", ...item.cuts.map(index => chip(index))),
        el("p", "help", costLine(item.cuts)),
        el("div", "button-row", use)));
    }
    parts.push(section);
    if (others.length) parts.push(more);
    parts.push(el("div", "button-row", action("Cerrar", "ghost", "close", () => document.getElementById("takes-dialog").close())));
    body.replaceChildren(...parts);
  }

  // Avisos que impiden animar (o que conviene leer antes).
  function takeProblems(take, prompt) {
    const plan = prompt.plan;
    const block = [], warn = [];
    if (!cloudKeys.wavespeed) block.push("Registra WAVESPEED_API_KEY como Secret en Cloudflare para animar con WaveSpeed.");
    if (plan.over) block.push("Los cortes suman " + secondsText(plan.raw) + " con los márgenes y MAGI-2 hace hasta 30 s: quita un corte.");
    const stale = staleVideoCuts().filter(cut => take.cuts.includes(cut.index));
    if (stale.length) block.push("Antes de animar, actualiza el prompt de video de " + (stale.length === 1 ? "el corte " : "los cortes ") + cutsWord(stale.map(cut => cut.index)) + " para sus tiempos nuevos (el aviso «Cambió» de la lista).");
    if (prompt.stale) block.push("Los cortes o sus tiempos cambiaron desde que editaste el prompt de la toma: rehazlo o revísalo (al editarlo, se da por revisado).");
    const groups = new Set(take.cuts.map(index => groupOf(planCutOf(index))));
    if (groups.size > 1) warn.push("No todos los cortes tienen el mismo lugar, las mismas personas y el mismo look. " + (take.mode === "image" ? "MAGI-2 parte de una sola imagen: los planos con otro lugar o ropa pueden salir mal." : "Revisa que cada imagen muestre lo que pide su plano."));
    const unknown = take.cuts.filter(index => cutRefs(planCutOf(index)).chars.some(entry => entry.unknownLook));
    if (unknown.length) warn.push("Falta elegir el look de un personaje en " + (unknown.length === 1 ? "el corte " : "los cortes ") + cutsWord(unknown) + ".");
    if (take.video?.sig && take.video.sig !== layoutSig(plan)) warn.push("Los cortes o sus tiempos cambiaron desde que se animó esta toma: vuelve a animarla para que coincida.");
    return { block, warn };
  }

  function renderTake(body, take) {
    const prompt = promptOf(take);
    const plan = prompt.plan;
    const busy = ui.busy[take.id];
    const problems = takeProblems(take, prompt);
    const back = action("Todas las tomas", "compact ghost", "back", () => { ui.view = null; render(); });
    const parts = [el("div", "button-row take-back", back),
      el("h3", "take-title", takeName(take) + " · cortes " + cutsWord(take.cuts)),
      el("p", "help", [groupText(planCutOf(take.cuts[0])), costLine(take.cuts)].filter(Boolean).join(" · "))];
    for (const text of problems.block) parts.push(el("p", "audio-warn", text));
    for (const text of problems.warn) parts.push(el("p", "audio-warn", text));

    // 1 · Planos
    const shots = el("ol", "take-shots");
    plan.shots.forEach((shot, i) => {
      const cut = planCutOf(shot.cut);
      const row = el("li", "take-shot", el("span", "media-num", String(i + 1)), el("span", "take-shot-text",
        el("strong", "", "Corte " + pad2(shot.cut) + " · " + secondsText(shot.d)),
        el("span", "", " · en la toma de " + secondsText(shot.a) + " a " + secondsText(shot.b) + (cut.lipsync ? " · lipsync" : "") + ". " + shortText(cut.shot || cut.action, 120))));
      if (take.cuts.length > 2 && !busy) {
        const remove = el("button", "button ghost icon-button compact", icon("close"));
        remove.type = "button";
        remove.setAttribute("aria-label", "Quitar el corte " + pad2(shot.cut) + " de la toma");
        remove.addEventListener("click", () => {
          take.cuts = take.cuts.filter(index => index !== shot.cut);
          saveTakes(takesNow());
          render();
          rerenderPrompts();
        });
        row.append(remove);
      }
      shots.append(row);
    });
    const step1 = el("section", "media-step", el("h3", "", el("span", "media-num", "1"), "Planos"), shots,
      el("p", "help", "Cada corte es un plano, en el orden del video. Entre planos queda un margen de " + secondsText(plan.shots[1]?.pre || MARGIN) + " a cada lado: MAGI-2 no corta exacto en el segundo pedido, y de cada plano se guarda solo el tramo exacto de su corte."));
    const taken = new Set(takesNow().filter(item => item !== take).flatMap(item => item.cuts));
    const candidates = state.plan.cuts.filter(cut => !take.cuts.includes(cut.index) && !taken.has(cut.index));
    if (candidates.length && !busy && take.cuts.length < MAX_SHOTS) {
      const group = groupOf(planCutOf(take.cuts[0]));
      const select = el("select", "", el("option", "", "Agregar un corte…"));
      select.id = "take-add-" + take.id;
      select.options[0].value = "";
      for (const cut of candidates) {
        const fits = !layout([...take.cuts, cut.index]).over;
        const option = el("option", "", pad2(cut.index) + " · " + secondsText(cutSpan(cut)) + " · " + shortText(cut.shot || cut.action, 50) +
          (groupOf(cut) !== group ? " (otro lugar, personas o look)" : "") + (hasVideo(cut.index) ? " (ya tiene video)" : "") + (fits ? "" : " (no cabe en 30 s)"));
        option.value = String(cut.index);
        option.disabled = !fits;
        select.append(option);
      }
      select.addEventListener("change", () => {
        const index = Number(select.value);
        if (!index) return;
        take.cuts = [...take.cuts, index].sort((a, b) => a - b);
        saveTakes(takesNow());
        render();
        rerenderPrompts();
      });
      step1.append(labeled(select.id, "Agregar un corte a esta toma", select));
    }
    parts.push(step1);

    // 2 · Imagen de inicio y prompt
    const step2 = el("section", "media-step", el("h3", "", el("span", "media-num", "2"), "Imagen y prompt"));
    const modes = el("div", "media-grid take-modes");
    for (const [value, text] of [["image", "Imagen clave (recomendado)"], ["refs", "Prueba: una imagen por plano"]]) {
      const radio = el("input", "");
      radio.type = "radio";
      radio.name = "take-mode-" + take.id;
      radio.value = value;
      radio.checked = take.mode === value;
      radio.disabled = Boolean(busy);
      radio.addEventListener("change", () => {
        take.mode = value;
        saveTakes(takesNow());
        render();
      });
      modes.append(el("label", "choice", radio, el("span", "", text)));
    }
    step2.append(modes, el("p", "help", take.mode === "image" ?
      "MAGI-2 empieza exactamente en la imagen del corte " + pad2(take.cuts[0]) + " (hecha como siempre, con sus referencias) y arma los demás planos con el prompt. Es lo que mejor mantiene la cara." :
      "Prueba con MAGI-2 con referencias: recibe la imagen de cada corte y las sigue como guía, pero no empieza exacto en ninguna y la cara puede variar. Sirve para comparar."));
    const images = el("div", "take-thumbs");
    images.id = "take-images-" + take.id;
    step2.append(images);
    fillImages(take, images);
    const area = el("textarea", "media-prompt take-prompt");
    area.id = "take-prompt-" + take.id;
    area.value = prompt.text;
    area.rows = 10;
    area.maxLength = 15000;
    area.disabled = Boolean(busy);
    area.addEventListener("input", () => {
      take.prompt = area.value;
      take.promptFor = prompt.sig;
      if (!area.value.trim()) { delete take.prompt; delete take.promptFor; }
      keepDraft();
    });
    area.addEventListener("change", () => render());
    const copy = action("Copiar prompt", "compact ghost", "copy", async () => {
      try { await navigator.clipboard.writeText(area.value); toast("Prompt de la toma copiado."); } catch { area.select(); toast("Selecciona el texto y cópialo."); }
    });
    const tools = [copy];
    if (prompt.edited) tools.push(action("Rehacer el prompt", "compact ghost", "refresh", () => {
      delete take.prompt;
      delete take.promptFor;
      saveTakes(takesNow());
      render();
    }));
    step2.append(labeled(area.id, "Prompt de la toma (" + (prompt.edited ? "editado por ti" : "un plano por corte, con sus segundos") + ")", area), el("div", "button-row", ...tools));
    parts.push(step2);

    // 3 · Animar
    const name = takeBase(take);
    const go = action("Animar la toma · " + plan.total + " s · " + usd(plan.total * price()), "", "video", () => animate(take));
    go.id = "take-go-" + take.id;
    go.disabled = Boolean(busy) || problems.block.length > 0;
    const status = el("p", "status");
    status.id = "takes-status-" + take.id;
    status.setAttribute("role", "status");
    const step3 = el("section", "media-step", el("h3", "", el("span", "media-num", "3"), "Animar la toma"),
      el("p", "help", "MAGI-2 · 1080p a 25 fps · sin sonido · cobra los " + plan.total + " s de la toma. Se guarda entera como " + name + ".mp4 y cada corte exacto como corte-NN.mp4" +
        (driveConfigured() ? ", también en Google Drive" : "") + ". Si recargas mientras anima, la app la recupera al volver."),
      el("div", "button-row", go), status);
    if (ui.status[take.id]) paintStatus(status, ui.status[take.id].message, ui.status[take.id].tone);
    if (take.video) step3.append(resultBlock(take, "video"));
    parts.push(step3);

    // 4 · Lipsync
    const lip = lipBlock(take);
    if (lip) parts.push(lip);
    parts.push(el("div", "button-row", action("Cerrar", "ghost", "close", () => document.getElementById("takes-dialog").close())));
    body.replaceChildren(...parts);
  }

  // Imagen clave (o una por plano) en pequeño; si falta, botón para crearla en la ventana del corte.
  async function fillImages(take, box) {
    const wanted = take.mode === "image" ? [take.cuts[0]] : take.cuts;
    box.replaceChildren(el("p", "help", "Buscando " + (wanted.length === 1 ? "la imagen clave" : "las imágenes") + "…"));
    const found = await Promise.all(wanted.map(index => cutImage(index).then(record => record?.blob || null).catch(() => null)));
    if (!box.isConnected) return;
    const missing = wanted.filter((index, i) => !found[i]);
    box.replaceChildren(...wanted.map((index, i) => {
      if (!found[i]) return null;
      const image = el("img", "");
      image.alt = "Imagen del corte " + pad2(index);
      image.src = URL.createObjectURL(found[i]);
      image.addEventListener("load", () => URL.revokeObjectURL(image.src), { once: true });
      return el("figure", "take-thumb", image, el("figcaption", "", (take.mode === "image" ? "Imagen clave · " : "Plano " + (i + 1) + " · ") + "corte " + pad2(index)));
    }).filter(Boolean));
    if (missing.length) {
      const first = missing[0];
      box.append(el("p", "audio-warn", "Falta la imagen " + (missing.length === 1 ? "del corte " : "de los cortes ") + cutsWord(missing) + ". " +
        (take.mode === "image" ? "Es la imagen clave: créala como siempre, con sus referencias, y vuelve aquí." : "Créalas en la ventana de cada corte.")),
        action("Crear la imagen del corte " + pad2(first), "compact", "spark", () => openMedia(planCutOf(first), "image")));
      const go = document.getElementById("take-go-" + take.id);
      if (go) go.disabled = true;
    }
    drawIcons(box);
  }

  function resultBlock(take, kind) {
    const saved = kind === "lip" ? take.lip : take.video;
    const memory = ui.blobs.get(take.id + ":" + kind);
    const box = el("div", "take-result");
    if (memory?.take) {
      const video = el("video", "media-result");
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.src = memory.url ||= URL.createObjectURL(memory.take);
      box.append(video);
    }
    box.append(el("p", "media-caption", (kind === "lip" ? "Lipsync de la toma" : "Toma") + " guardada " + formatWhen(saved.at) + " como " + saved.file + (saved.dur ? " (" + secondsText(saved.dur) + ")" : "") + "."));
    const rows = el("ul", "take-pieces");
    for (const piece of saved.pieces || []) {
      const row = el("li", "", el("span", "", "Corte " + pad2(piece.cut) + ": de " + secondsText(piece.start) + " a " + secondsText(piece.start + piece.length) + " de la toma" + (piece.file ? " → " + piece.file : "") + (piece.short ? " (quedó más corto que el corte)" : "")));
      const blob = memory?.pieces?.get(piece.cut);
      if (blob) row.append(action("Descargar", "compact ghost", "download", () => downloadBlob(blob, (piece.file || "corte-" + pad2(piece.cut) + ".mp4").split("/").pop())));
      rows.append(row);
    }
    box.append(rows);
    for (const note of saved.notes || []) box.append(el("p", "audio-warn", note));
    if (memory?.take) box.append(el("div", "button-row", action("Descargar la toma entera", "compact ghost", "download", () => downloadBlob(memory.take, saved.file.split("/").pop()))));
    return box;
  }

  // ---------- Animar ----------
  async function newJob(kind, suffix, cutIndex) {
    const base = await mediaJob(kind, suffix);   // Pide la carpeta con el gesto del clic, como la ventana del corte.
    return { ...base, cutIndex, session: -2 };
  }

  async function animate(take) {
    if (ui.busy[take.id]) return;
    const prompt = promptOf(take);
    const plan = prompt.plan;
    if (takeProblems(take, prompt).block.length) return render();
    const text = prompt.text.trim();
    if (!text) return setStatus(take.id, "Escribe el prompt de la toma.", "error");
    const first = take.cuts[0];
    const job = await newJob("video", "", first);
    const task = waveTask(job, {});
    const show = (message, tone) => setStatus(take.id, message, tone);
    ui.busy[take.id] = "video";
    render();
    try {
      let path, body;
      if (take.mode === "refs") {
        const blobs = await Promise.all(take.cuts.map(index => cutImage(index).then(record => record?.blob || null)));
        const missing = take.cuts.filter((index, i) => !blobs[i]);
        if (missing.length) throw new Error("Falta la imagen " + (missing.length === 1 ? "del corte " : "de los cortes ") + cutsWord(missing) + ".");
        const images = [];
        for (const [i, blob] of blobs.entries()) {
          show("Subiendo la imagen del plano " + (i + 1) + " de " + blobs.length + "…");
          images.push(await uploadToWave(blob, "toma-plano-" + (i + 1) + "-corte-" + pad2(take.cuts[i])));
        }
        path = R2V;
        body = { prompt: text, images, aspect_ratio: state.plan.format, duration: plan.total, generate_audio: false };
      } else {
        const key = await cutImage(first);
        if (!key?.blob) throw new Error("Falta la imagen clave (la del corte " + pad2(first) + ").");
        show("Subiendo la imagen clave…");
        path = I2V;
        body = { image: await uploadToWave(key.blob, "inicio-toma-corte-" + pad2(first)), prompt: text, duration: plan.total, aspect_ratio: state.plan.format, generate_audio: false };
      }
      take.runs = (take.runs || 0) + 1;
      saveTakes(takesNow());
      const model = "MAGI-2" + (take.mode === "refs" ? " referencias" : "");
      Object.assign(task, {
        what: "Toma", slot: "take", model,
        usage: { model, purpose: "Toma de los cortes " + cutsWord(take.cuts), units: plan.total, unit: "segundos", cost: price() * plan.total },
        take: {
          id: take.id, kind: "video", cuts: take.cuts.slice(), total: plan.total, sig: layoutSig(plan), mode: take.mode,
          base: takeBase(take) + (take.runs > 1 ? "-" + take.runs : ""),
          shots: plan.shots.map(shot => ({ cut: shot.cut, d: shot.d, pre: shot.pre, post: shot.post, a: shot.a, b: shot.b })),
        },
      });
      const label = "Toma con " + model;
      const result = await waveRun(path, body, {
        onTick: (elapsed, phase) => show(waveProgress(label, elapsed, phase) + (phase === "created" && elapsed >= 60 ? ". WaveSpeed tiene cola: el tiempo de espera depende de ellos, no de la app." : ""), "busy"),
        limit: 1500000, onId: id => waveClaim(task, id),
      });
      show("Descargando la toma…", "busy");
      task.remote = result.remote;
      const blob = await waveDownload(result.id, 600000);
      const saved = await finishWave(task, job, blob);
      show(saved.takeText, saved.warn ? "warn" : "success");
      loadWaveBalance();
    } catch (error) {
      show(waveSettle(task, error), "error");
    } finally {
      if (task.id) waveRelease(task.id);
      delete ui.busy[take.id];
      render();
    }
  }

  // Paso final, en vivo o al recuperar después de recargar (lo llama finishWave del archivo principal, ya con el gasto anotado).
  async function finish(task, job, blob) {
    const info = task.take;
    const lipsync = info.kind === "lipsync";
    const say = (message) => setStatus(info.id, message, "busy");
    const at = isoDate();
    say("Guardando la toma entera…");
    const base = info.base + (lipsync ? "-lipsync" : "");
    const whole = await saveGeneratedFile({ ...job, kind: lipsync ? "lipsync" : "video", suffix: "" }, blob, { base, driveFirst: true });
    const buffer = await blob.arrayBuffer();
    let length = 0;
    try { length = recorteMp4.info(buffer).duration; } catch { /* Se usa lo pedido. */ }
    const total = length || info.total;
    const notes = [];
    let bounds = info.bounds, fps = info.fps || 25;
    if (!lipsync) {
      say("Buscando dónde cambia cada plano…");
      const found = await detect(buffer, info, total, percent => say("Buscando dónde cambia cada plano… " + percent + " %"));
      bounds = found.bounds;
      fps = found.fps;
      notes.push(...found.notes);
    } else if (Math.abs(total - info.total) > 0.2) notes.push("El lipsync dura " + secondsText(total) + " y la toma " + secondsText(info.total) + ": revisa que la boca coincida.");
    const pieces = lipsync ? info.pieces.filter(piece => info.lipCuts.includes(piece.cut)).map(piece => ({ ...piece })) : place(info.shots, bounds, fps);
    const cuts = await cutPieces(buffer, pieces, (i) => say("Guardando el corte " + pad2(pieces[i].cut) + " exacto (" + (i + 1) + " de " + pieces.length + ")…"));
    const memory = { take: blob, pieces: new Map() };
    const files = [];
    for (const [i, piece] of pieces.entries()) {
      const result = cuts[i];
      if (result.note) notes.push(result.note);
      const pieceBlob = new Blob([result.bytes], { type: "video/mp4" });
      const pieceJob = { ...job, kind: lipsync ? "lipsync" : "video", suffix: lipsync ? "-lipsync" : "", cutIndex: piece.cut };
      const saved = await saveGeneratedFile(pieceJob, pieceBlob, { skipProject: true, driveFirst: true });
      piece.file = saved.file;
      if (result.duration < piece.length - 0.05) piece.short = true;
      memory.pieces.set(piece.cut, pieceBlob);
      files.push(saved.file);
      const cut = planCutOf(piece.cut);
      if (cut && state.id === job.projectId) rememberGenerated(pieceJob, { ...saved, dur: result.duration, full: { file: whole.file, drive: whole.drive, dur: total, lead: piece.start } },
        task.model + " · toma", at, { range: unitsRange(cut) });
    }
    const take = state.id === job.projectId ? takeById(info.id) : null;
    const record = { file: whole.file, base, at, model: task.model, dur: round3(total), sig: info.sig, bounds: bounds.map(round3), pieces, notes };
    if (whole.drive) record.drive = whole.drive;
    if (task.remote && !lipsync) { record.remote = task.remote; record.remoteAt = at; }
    if (take) {
      take[lipsync ? "lip" : "video"] = record;
      if (!lipsync) delete take.lip;
      saveTakes(takesNow());
    }
    const old = ui.blobs.get(info.id + ":" + (lipsync ? "lip" : "video"));
    if (old?.url) URL.revokeObjectURL(old.url);
    ui.blobs.set(info.id + ":" + (lipsync ? "lip" : "video"), memory);
    if (task.id) wavePendingDrop(task.id);
    const shorts = pieces.filter(piece => piece.short).map(piece => pad2(piece.cut));
    const takeText = (lipsync ? "Lipsync de la toma" : "Toma") + " guardada como " + whole.file + " en " + whole.where + ". " +
      (files.length === 1 ? "Corte exacto: " : files.length + " cortes exactos: ") + files.join(", ") + "." +
      (shorts.length ? " Ojo: " + (shorts.length === 1 ? "el corte " : "los cortes ") + shorts.join(", ") + " quedaron más cortos que su corte." : "") +
      (notes.length ? " " + notes.join(" ") : "");
    render();
    rerenderPrompts();
    return { file: whole.file, where: whole.where, ok: whole.ok, takeText, warn: notes.length > 0 || shorts.length > 0, blob };
  }

  // ---------- Dónde cambia cada plano ----------
  // Se decodifica la toma en el navegador (WebCodecs), cada cuadro se reduce a 32×32 en grises y se mide cuánto cambia
  // respecto del anterior. Un corte seco es un salto mucho mayor que el movimiento normal.
  async function decodeAll(video, onFrame, progress) {
    let failure = null;
    const decoder = new VideoDecoder({
      output: (frame) => { try { onFrame(frame); } catch (error) { failure ||= error; } finally { frame.close(); } },
      error: (error) => { failure ||= error; },
    });
    decoder.configure({ codec: video.codec, description: video.description, codedWidth: video.width, codedHeight: video.height });
    const list = video.frames;
    for (let i = 0; i < list.length && !failure; i++) {
      while (decoder.decodeQueueSize > 6 && !failure) await wait(2);
      const frame = list[i];
      decoder.decode(new EncodedVideoChunk({ type: frame.key ? "key" : "delta", timestamp: Math.round(frame.time * 1e6), duration: Math.round(frame.dur * 1e6), data: frame.data }));
      if (progress && i % 25 === 0) { progress(Math.round(i / list.length * 100)); await wait(0); }
    }
    if (!failure) await decoder.flush().catch(error => { failure ||= error; });
    try { decoder.close(); } catch { /* Ya estaba cerrado. */ }
    if (failure) throw failure;
  }

  function median(values) {
    if (!values.length) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }

  async function detect(buffer, info, total, progress) {
    const planned = info.shots.slice(0, -1).map(shot => shot.b);
    const timesText = (list) => list.map(value => secondsText(value)).join(", ");
    const fallback = (why, fps = 25) => ({ bounds: [0, ...planned, total], fps, notes: [why + " Corté en los segundos pedidos (" + timesText(planned) + "): revisa esos cortes."] });
    let source;
    try { source = recorteMp4.frames(buffer); } catch (error) { return fallback("No pude leer los cuadros de la toma (" + error.message + ")."); }
    const fps = source.video ? 1 / (median(source.video.frames.map(frame => frame.dur)) || 0.04) : 25;
    if (!source.video || typeof VideoDecoder !== "function") return fallback("Este navegador no puede revisar los cuadros del video.", fps);
    const canvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(32, 32) : Object.assign(document.createElement("canvas"), { width: 32, height: 32 });
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const signs = [];
    try {
      await decodeAll(source.video, (frame) => {
        context.drawImage(frame, 0, 0, 32, 32);
        const data = context.getImageData(0, 0, 32, 32).data;
        const gray = new Float32Array(1024);
        for (let p = 0; p < 1024; p++) gray[p] = data[p * 4] * 0.299 + data[p * 4 + 1] * 0.587 + data[p * 4 + 2] * 0.114;
        signs.push({ time: frame.timestamp / 1e6, gray });
      }, progress);
    } catch (error) {
      return fallback("No pude revisar los cuadros de la toma (" + error.message + ").", fps);
    }
    signs.sort((a, b) => a.time - b.time);
    const frames = signs.filter(sign => sign.time > -0.001 && sign.time < total - 0.001);
    if (frames.length < 3) return fallback("La toma tiene muy pocos cuadros.", fps);
    const diff = frames.map((sign, k) => {
      if (!k) return 0;
      let sum = 0;
      for (let p = 0; p < 1024; p++) sum += Math.abs(sign.gray[p] - frames[k - 1].gray[p]);
      return sum / 1024;
    });
    const base = median(diff.slice(1));
    const peak = (k) => diff[k] >= diff[k - 1] && diff[k] >= (diff[k + 1] ?? 0);
    const strong = [];
    for (let k = 1; k < diff.length; k++) if (diff[k] >= Math.max(12, 4 * base) && peak(k)) strong.push(k);
    const notes = [];
    let chosen;
    if (strong.length === planned.length) chosen = strong.slice();
    else {
      // Cerca de cada segundo pedido: el salto más grande, si es claramente mayor que el movimiento de alrededor.
      chosen = planned.map((time, i) => {
        const low = Math.max(time - 1, i ? (planned[i - 1] + time) / 2 : 0.2), high = Math.min(time + 1, i + 1 < planned.length ? (planned[i + 1] + time) / 2 : total - 0.2);
        let best = -1;
        for (let k = 1; k < frames.length; k++) if (frames[k].time >= low && frames[k].time <= high && (best < 0 || diff[k] > diff[best])) best = k;
        if (best < 0) return -1;
        const around = [];
        for (let k = 1; k < frames.length; k++) if (Math.abs(frames[k].time - frames[best].time) <= 2.5 && Math.abs(k - best) > 1) around.push(diff[k]);
        return diff[best] >= Math.max(10, 3 * median(around)) ? best : -1;
      });
    }
    const times = chosen.map((k, i) => k > 0 ? frames[k].time : planned[i]);
    chosen.forEach((k, i) => {
      if (k <= 0) notes.push("No encontré el cambio al plano " + (i + 2) + " cerca del segundo " + secondsText(planned[i]) + ": corté en el segundo pedido. Revisa los cortes " + pad2(info.shots[i].cut) + " y " + pad2(info.shots[i + 1].cut) + ".");
      else if (Math.abs(times[i] - planned[i]) > 1) notes.push("El cambio al plano " + (i + 2) + " llegó en el segundo " + secondsText(times[i]) + " (se pidió en el " + secondsText(planned[i]) + ").");
    });
    for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] < 0.3) return fallback("Los cambios de plano encontrados no siguen el orden pedido.", fps);
    const used = new Set(chosen.filter(k => k > 0));
    const extra = strong.filter(k => !used.has(k) && [...used].every(u => Math.abs(frames[u].time - frames[k].time) > 0.3)).map(k => frames[k].time);
    if (extra.length) notes.push("MAGI-2 hizo " + (extra.length === 1 ? "un cambio de plano de más en el segundo " : "cambios de plano de más en los segundos ") + timesText(extra.slice(0, 4)) + ": si cae dentro de un corte, ese corte muestra dos planos.");
    return { bounds: [0, ...times.map(round3), round3(total)], fps, notes };
  }

  // Dónde queda el tramo exacto de cada corte dentro de su plano real: con el mismo reparto de márgenes que se pidió.
  // Se deja un cuadro de resguardo junto a cada cambio de plano. El primer plano empieza en el cuadro 0 (la imagen clave).
  function place(shots, bounds, fps) {
    const guard = 1 / (fps || 25), n = shots.length;
    return shots.map((shot, i) => {
      const low = bounds[i] + (i ? guard : 0), high = bounds[i + 1] - (i < n - 1 ? guard : 0);
      const room = high - low;
      const weight = shot.pre + shot.post > 0 ? shot.pre / (shot.pre + shot.post) : 0;
      if (room >= shot.d - 1e-6) return { cut: shot.cut, start: round3(low + (room - shot.d) * weight), length: shot.d };
      return { cut: shot.cut, start: round3(Math.max(0, low)), length: round3(Math.max(0.1, room)), short: true };
    });
  }

  // ---------- Guardar cada corte exacto ----------
  // Si el tramo empieza en un cuadro clave (el primer plano), se recorta sin tocar. Si empieza a mitad de la toma, se
  // vuelve a codificar ese tramo en el navegador para que empiece con su propio cuadro clave y no arrastre cuadros de
  // otro plano. Si el navegador no puede, se recorta igual y se avisa.
  function startsOnKey(video, start) {
    const frame = video.frames.find(item => item.time <= start + 1e-6 && start + 1e-6 < item.time + item.dur);
    return Boolean(frame?.key);
  }

  async function encoderConfig(video, fps) {
    if (typeof VideoEncoder !== "function" || typeof VideoDecoder !== "function") return null;
    const { width, height } = video;
    if (!width || !height || width % 2 || height % 2) return null;
    const blocks = Math.ceil(width / 16) * Math.ceil(height / 16);
    const level = blocks <= 8192 ? "28" : blocks <= 22080 ? "33" : "34";
    const bitrate = Math.round(Math.min(25e6, Math.max(6e6, (video.bitrate || 8e6) * 1.5)));
    for (const profile of ["6400", "4D40", "42E0"]) {
      const config = { codec: "avc1." + profile + level, width, height, bitrate, framerate: Math.round(fps) || 25, avc: { format: "avc" }, latencyMode: "quality" };
      try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { /* Se prueba el siguiente. */ }
    }
    return null;
  }

  async function encodePieces(video, targets, config, progress) {
    const typical = median(video.frames.map(frame => frame.dur)) || 0.04;
    let failure = null;
    const jobs = targets.map(target => ({ target, encoder: null, chunks: [], description: null, first: null, count: 0, flushing: null }));
    const open = (job) => {
      job.encoder = new VideoEncoder({
        output: (chunk, meta) => {
          const description = meta?.decoderConfig?.description;
          if (description && !job.description) job.description = ArrayBuffer.isView(description) ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength).slice() : new Uint8Array(description).slice();
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          job.chunks.push({ data, pts: chunk.timestamp / 1e6, dur: (chunk.duration || typical * 1e6) / 1e6, key: chunk.type === "key" });
        },
        error: (error) => { failure ||= error; },
      });
      job.encoder.configure(config);
      progress?.(jobs.indexOf(job));
    };
    const finishJob = (job) => {
      job.flushing ||= job.encoder.flush().then(() => job.encoder.close(), error => { failure ||= error; });
    };
    const decoder = new VideoDecoder({
      output: (frame) => {
        try {
          const time = frame.timestamp / 1e6, dur = (frame.duration || typical * 1e6) / 1e6;
          for (const job of jobs) {
            const { start, length } = job.target;
            if (job.flushing) continue;
            if (time < start + length - 1e-6 && time + dur > start + 1e-6) {
              if (!job.encoder) open(job);
              if (job.first === null) job.first = time;
              const copy = new VideoFrame(frame, { timestamp: Math.round((time - job.first) * 1e6), duration: Math.round(dur * 1e6) });
              job.encoder.encode(copy, { keyFrame: job.count % 50 === 0 });
              copy.close();
              job.count++;
            } else if (job.encoder && time >= start + length - 1e-6) finishJob(job);
          }
        } catch (error) {
          failure ||= error;
        } finally {
          frame.close();
        }
      },
      error: (error) => { failure ||= error; },
    });
    decoder.configure({ codec: video.codec, description: video.description, codedWidth: video.width, codedHeight: video.height });
    const lastEnd = Math.max(...targets.map(target => target.start + target.length));
    const firstStart = Math.min(...targets.map(target => target.start));
    let from = 0;
    for (let i = 0; i < video.frames.length; i++) if (video.frames[i].key && video.frames[i].time <= firstStart + 1e-6) from = i;
    for (let i = from; i < video.frames.length && !failure; i++) {
      const frame = video.frames[i];
      // Un segundo después del último tramo ya no hace falta nada (aunque haya cuadros B).
      if (frame.time > lastEnd + 1) break;
      while (!failure && (decoder.decodeQueueSize > 4 || jobs.some(job => job.encoder && !job.flushing && job.encoder.encodeQueueSize > 6))) await wait(2);
      decoder.decode(new EncodedVideoChunk({ type: frame.key ? "key" : "delta", timestamp: Math.round(frame.time * 1e6), duration: Math.round(frame.dur * 1e6), data: frame.data }));
    }
    if (!failure) await decoder.flush().catch(error => { failure ||= error; });
    try { decoder.close(); } catch { /* Ya estaba cerrado. */ }
    for (const job of jobs) if (job.encoder && !job.flushing) finishJob(job);
    await Promise.all(jobs.map(job => job.flushing));
    if (failure) throw failure;
    return jobs.map(job => {
      if (!job.chunks.length || !job.description) throw new Error("el codificador no entregó el tramo");
      return { description: job.description, first: job.first, frames: job.chunks };
    });
  }

  async function cutPieces(buffer, pieces, progress) {
    const results = pieces.map(() => null);
    let source = null;
    try { source = recorteMp4.frames(buffer); } catch { /* Se recorta sin volver a codificar. */ }
    const fps = source?.video ? 1 / (median(source.video.frames.map(frame => frame.dur)) || 0.04) : 25;
    const needs = pieces.map(piece => !source?.video || !startsOnKey(source.video, piece.start));
    let why = "";
    const encode = pieces.filter((piece, i) => needs[i]);
    if (encode.length && source?.video) {
      const config = await encoderConfig(source.video, fps);
      if (!config) why = "este navegador no puede volver a codificar video";
      else {
        try {
          const encoded = await encodePieces(source.video, encode, config, (k) => progress?.(pieces.indexOf(encode[k])));
          for (const [k, piece] of encode.entries()) {
            const out = recorteMp4.rebuild(buffer, piece.start, piece.length, encoded[k]);
            const meta = await mediaMeta(new Blob([out.bytes], { type: "video/mp4" }), "video");
            if (!meta.width || Math.abs(meta.duration - out.duration) > 0.15) throw new Error("el navegador no pudo leer el tramo nuevo");
            results[pieces.indexOf(piece)] = { bytes: out.bytes, duration: out.duration, clean: true };
          }
        } catch (error) {
          why = error.message;
          encode.forEach(piece => { results[pieces.indexOf(piece)] = null; });
        }
      }
    } else if (encode.length) why = "no pude leer los cuadros de la toma";
    for (const [i, piece] of pieces.entries()) {
      if (results[i]) continue;
      progress?.(i);
      const out = recorteMp4.trim(buffer, piece.start, piece.length);
      results[i] = {
        bytes: out.bytes, duration: out.duration, clean: !needs[i],
        note: needs[i] ? "El corte " + pad2(piece.cut) + " se recortó sin volver a codificar (" + why + "): la app y Chrome lo muestran exacto, pero algún editor podría mostrar al inicio parte del plano anterior. Si pasa, recórtalo de la toma entera." : "",
      };
    }
    return results;
  }

  // ---------- Lipsync de la toma ----------
  function lipInfo(take) {
    const lipCuts = take.cuts.filter(index => planCutOf(index)?.lipsync);
    if (!lipCuts.length) return null;
    if (!take.video?.pieces?.length || !take.video.bounds) return { lipCuts, missing: "Primero anima la toma: el audio se arma con los segundos donde quedó cada plano." };
    if (take.video.sig !== layoutSig(layout(take.cuts))) return { lipCuts, missing: "Los cortes o sus tiempos cambiaron desde que se animó la toma: vuelve a animarla antes del lipsync." };
    if (state.plan.music) {
      if (audioFiles.vocal?.buffer) return { lipCuts, ready: true, kind: "vocal", label: "Voz aislada de la canción, en el lugar de cada plano" };
      const saved = state.music.vocal;
      if (saved?.driveId && driveLinked() && !drive.audioLoading.has(state.id + ":vocal")) driveDownloadAudio("vocal");
      return { lipCuts, missing: saved ? "La voz aislada «" + saved.name + "» no está en este equipo todavía" + (saved.driveId && driveLinked() ? ": la estoy trayendo de Google Drive, vuelve a abrir la toma en unos segundos." : ". Adjúntala en el paso 01.") : "Sube la voz aislada en el paso 01." };
    }
    const langs = narrationLangs().filter(lang => take.cuts.some(index => state.audio.clips["narr:" + lang + ":" + index]));
    if (!langs.length) return { lipCuts, missing: "Todavía no hay narración de estos cortes. Grábala o genérala en el paso 05 Audio." };
    const lang = langs.includes(ui.lipLang) ? ui.lipLang : langs[0];
    return { lipCuts, ready: true, kind: "narr", langs, lang, label: "Narración en " + AUDIO_LANGS[lang].name.toLowerCase() + " de cada corte, en el lugar de su plano" };
  }

  const lipModels = (take) => Object.fromEntries(Object.entries(WAVE_LIPSYNC_MODELS).filter(([, model]) => !model.videoMax || (take.video?.dur || layout(take.cuts).total) <= model.videoMax));

  function lipBlock(take) {
    const info = lipInfo(take);
    if (!info) return null;
    const step = el("section", "media-step", el("h3", "", el("span", "media-num", "4"), "Lipsync de la toma"));
    step.append(el("p", "help", "Cortes con lipsync en esta toma: " + cutsWord(info.lipCuts) + ". Se envía toda la toma con la voz de cada corte en el segundo exacto donde quedó su plano (en los márgenes va la voz de alrededor). Se guarda cada corte con lipsync exacto (corte-NN-lipsync.mp4) y la toma entera."));
    if (!info.ready) {
      step.append(el("p", "audio-warn", info.missing));
      return step;
    }
    const models = lipModels(take);
    if (!models[ui.lipModel]) ui.lipModel = Object.keys(models)[0];
    const model = models[ui.lipModel];
    if (!model.prices[ui.lipRes]) ui.lipRes = model.resolution;
    const busy = ui.busy[take.id];
    const seconds = billSeconds(model, take.video.dur);
    const grid = el("div", "media-grid",
      labeled("take-lip-model", "Modelo de lipsync", choiceSelect("take-lip-model", models, ui.lipModel, value => { ui.lipModel = value; render(); })),
      labeled("take-lip-res", "Resolución", choiceSelect("take-lip-res", model.prices, ui.lipRes, value => { ui.lipRes = value; render(); }, (key, value) => RES_LABEL[key] + " · " + usdRate(value) + "/s")));
    step.append(grid, el("p", "help", model.note + (Object.keys(WAVE_LIPSYNC_MODELS).length > Object.keys(models).length ? " Kling Lipsync no aparece: acepta videos de hasta 10 s." : "")));
    if (info.kind === "narr" && info.langs.length > 1) step.append(labeled("take-lip-lang", "Idioma de la narración", choiceSelect("take-lip-lang", Object.fromEntries(info.langs.map(lang => [lang, AUDIO_LANGS[lang]])), info.lang, value => { ui.lipLang = value; ui.audio.delete(take.id); render(); })));
    const audioBox = el("div", "media-audio", el("p", "", info.label + " · " + secondsText(take.video.dur)));
    const ready = ui.audio.get(take.id);
    if (ready && ready.key === audioKey(take, info)) {
      const player = el("audio", "");
      player.controls = true;
      player.src = ready.url;
      audioBox.append(player);
    } else audioBox.append(action("Escuchar el audio que se envía", "compact ghost", "ear", async () => {
      try { await takeAudio(take, info); render(); } catch (error) { setStatus(take.id, error.message, "error"); }
    }));
    step.append(audioBox);
    const go = action("Lipsync de la toma · " + seconds + " s · " + usd(model.prices[ui.lipRes] * seconds), "", "mic", () => lipsync(take));
    go.disabled = Boolean(busy) || !cloudKeys.wavespeed;
    step.append(el("div", "button-row", go));
    if (take.lip) step.append(resultBlock(take, "lip"));
    return step;
  }

  const audioKey = (take, info) => take.video.file + "|" + take.video.at + "|" + info.kind + "|" + (info.lang || "") + "|" + (info.kind === "vocal" ? state.music.offset + ":" + clipStartOf() : "");

  // Audio de toda la toma: cada plano lleva la voz de su corte alineada con el tramo exacto que se guardó.
  async function takeAudio(take, info) {
    const key = audioKey(take, info);
    const cached = ui.audio.get(take.id);
    if (cached?.key === key) return cached;
    const { pieces, bounds, dur } = take.video;
    let rate = 44100, samples;
    if (info.kind === "vocal") {
      const buffer = audioFiles.vocal.buffer;
      rate = buffer.sampleRate;
      samples = new Float32Array(Math.ceil(dur * rate));
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
      pieces.forEach((piece, i) => {
        const cut = planCutOf(piece.cut);
        if (!cut) return;
        const songFrom = voiceRange(cut).base.from;
        const start = Math.max(0, Math.floor(bounds[i] * rate)), end = Math.min(samples.length, Math.ceil(bounds[i + 1] * rate));
        const shift = Math.round((songFrom - piece.start) * rate);
        for (let s = start; s < end; s++) {
          const at = s + shift;
          if (at < 0 || at >= buffer.length) continue;
          let value = 0;
          for (const channel of channels) value += channel[at];
          samples[s] = value / channels.length;
        }
      });
    } else {
      samples = new Float32Array(Math.ceil(dur * rate));
      for (const [i, piece] of pieces.entries()) {
        const blob = await ensureClip("narr:" + info.lang + ":" + piece.cut);
        if (!blob) continue;
        const decoded = await new OfflineAudioContext(1, 1, rate).decodeAudioData(await blob.arrayBuffer());
        const channels = Array.from({ length: decoded.numberOfChannels }, (_, c) => decoded.getChannelData(c));
        const start = Math.floor(piece.start * rate), end = Math.min(samples.length, Math.ceil(bounds[i + 1] * rate));
        for (let s = start; s < end && s - start < decoded.length; s++) {
          let value = 0;
          for (const channel of channels) value += channel[s - start];
          samples[s] = value / channels.length;
        }
      }
    }
    const blob = wavMono(samples, rate);
    if (cached?.url) URL.revokeObjectURL(cached.url);
    const ready = { key, blob, duration: dur, url: URL.createObjectURL(blob) };
    ui.audio.set(take.id, ready);
    return ready;
  }

  function wavMono(samples, rate) {
    const out = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const text = (at, value) => { for (let i = 0; i < value.length; i++) out.setUint8(at + i, value.charCodeAt(i)); };
    text(0, "RIFF"); out.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE"); text(12, "fmt ");
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true);
    out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); text(36, "data"); out.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) { const v = Math.max(-1, Math.min(1, samples[i])); out.setInt16(44 + i * 2, v < 0 ? v * 32768 : v * 32767, true); }
    return new Blob([out.buffer], { type: "audio/wav" });
  }

  // La toma entera: en memoria si se acaba de generar; si no, de la carpeta o de Google Drive.
  async function takeBlob(take) {
    const memory = ui.blobs.get(take.id + ":video");
    if (memory?.take) return memory.take;
    const file = take.video.file;
    if (rootFolder && !file.includes("/")) {
      try {
        if (rootWritable || await rootFolder.queryPermission({ mode: "read" }) === "granted") {
          const directory = await findEntry(rootFolder.getDirectoryHandle(state.folder || folderName(state)));
          const handle = directory && await findEntry(directory.getFileHandle(file));
          if (handle) return await handle.getFile();
        }
      } catch { /* Se intenta con Drive. */ }
    }
    if (take.video.drive && driveConfigured() && driveLinked()) return driveFetch(DRIVE_API + "/files/" + encodeURIComponent(take.video.drive) + "?alt=media", {}, "blob");
    throw new Error("No encuentro la toma entera (" + file + ") en este equipo ni en Google Drive.");
  }

  async function lipsync(take) {
    const info = lipInfo(take);
    if (ui.busy[take.id] || !info?.ready) return;
    const model = lipModels(take)[ui.lipModel];
    if (!model) return;
    const resolution = model.prices[ui.lipRes] ? ui.lipRes : model.resolution;
    const name = model.name.split(" · ")[0];
    const job = await newJob("lipsync", "-lipsync", take.cuts[0]);
    const task = waveTask(job, {});
    const show = (message, tone) => setStatus(take.id, message, tone);
    ui.busy[take.id] = "lip";
    render();
    try {
      show("Preparando el audio de la toma…");
      const audio = await takeAudio(take, info);
      if (model.audioBytes && audio.blob.size > model.audioBytes) throw new Error(name + " acepta audios de hasta 5 MB. Usa otro modelo.");
      const base = take.video.base || takeBase(take);
      // El audio queda junto a los videos, para poder hacer el lipsync también por fuera.
      await saveGeneratedFile({ ...job, kind: "audio", suffix: "" }, audio.blob, { base: base + "-voz", skipProject: true, driveFirst: true });
      show("Subiendo el audio…");
      const audioUrl = await uploadBlob(audio.blob, base + "-voz.wav", "el audio");
      let videoUrl = take.video.remote && Date.now() - Date.parse(take.video.remoteAt) < REMOTE_HOURS * 3600000 ? take.video.remote : "";
      if (!videoUrl) {
        show("Subiendo la toma…");
        videoUrl = await uploadBlob(await takeBlob(take), base + ".mp4", "la toma");
      }
      const seconds = billSeconds(model, audio.duration);
      const body = { video: videoUrl, audio: audioUrl, ...(model.extra || {}) };
      if (Object.keys(model.prices).length > 1) body.resolution = resolution;
      Object.assign(task, {
        what: "Lipsync de la toma", slot: "take", model: name,
        usage: { model: name, purpose: "Lipsync de la toma de los cortes " + cutsWord(take.cuts), units: seconds, unit: "segundos", cost: model.prices[resolution] * seconds },
        take: {
          id: take.id, kind: "lipsync", cuts: take.cuts.slice(), total: take.video.dur, sig: take.video.sig, base, lipCuts: info.lipCuts,
          bounds: take.video.bounds.slice(), pieces: take.video.pieces.map(piece => ({ cut: piece.cut, start: piece.start, length: piece.length })),
        },
      });
      const label = "Lipsync de la toma con " + name;
      const result = await waveRun(model.path, body, {
        onTick: (elapsed, phase) => show(waveProgress(label, elapsed, phase) + (phase === "created" && elapsed >= 60 ? ". WaveSpeed tiene cola: el tiempo de espera depende de ellos, no de la app." : ""), "busy"),
        limit: 1500000, onId: id => waveClaim(task, id),
      });
      show("Descargando el lipsync…", "busy");
      const blob = await waveDownload(result.id, 600000);
      const saved = await finishWave(task, job, blob);
      show(saved.takeText, saved.warn ? "warn" : "success");
      loadWaveBalance();
    } catch (error) {
      show(waveSettle(task, error), "error");
    } finally {
      if (task.id) waveRelease(task.id);
      delete ui.busy[take.id];
      render();
    }
  }

  // ---------- Estilos (solo de esta ventana) ----------
  function addStyles() {
    if (document.getElementById("takes-style")) return;
    const style = document.createElement("style");
    style.id = "takes-style";
    style.textContent = `
.takes-gen { width: min(820px, calc(100% - 20px)); }
.take-card { border: 1px solid var(--line-soft, var(--line)); border-radius: 10px; padding: 12px; display: grid; gap: 8px; background: #17171c; }
.take-card h4 { margin: 0; font: 700 15px var(--display); color: var(--ink); }
.take-card .help, .take-card .button-row { margin: 0; }
.take-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.take-chip { display: inline-flex; align-items: center; gap: 4px; min-height: 30px; border: 1px solid var(--line); border-radius: 999px; padding: 3px 10px; font: 650 12px var(--mono); color: var(--text); background: #1d1d24; }
.take-chip button { width: 24px; height: 24px; border-radius: 50%; border: 1px solid var(--line); background: var(--surface); color: var(--ink); display: grid; place-items: center; padding: 0; cursor: pointer; }
.take-chip button .icon { width: 12px; height: 12px; }
.take-back { margin: 0 0 4px; }
.take-title { margin: 0; font: 700 19px var(--display); }
.take-shots { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.take-shot { display: flex; align-items: flex-start; gap: 9px; }
.take-shot-text { flex: 1 1 auto; min-width: 0; color: var(--text); font-size: 13px; line-height: 1.45; }
.take-shot .icon-button { flex: none; }
.take-modes .choice > span { white-space: normal; text-align: center; min-height: 40px; padding: 6px 8px; }
.take-thumbs { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-start; }
.take-thumbs .help, .take-thumbs .audio-warn { flex: 1 1 100%; margin: 0; }
.take-thumb { margin: 0; display: grid; gap: 4px; justify-items: center; }
.take-thumb img { width: 84px; height: 84px; object-fit: cover; border-radius: 8px; border: 1px solid var(--line); display: block; }
.take-thumb figcaption { font: 600 11px var(--mono); color: var(--muted); }
.take-prompt { min-height: 190px; font: 13px/1.5 var(--mono); }
.take-result { display: grid; gap: 8px; justify-items: center; }
.take-pieces { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; width: 100%; }
.take-pieces li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px; color: var(--text); font-size: 13px; }
.take-result .audio-warn { justify-self: stretch; }
.take-line { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
.take-line > span { flex: 1 1 220px; }
.take-more { margin: 12px 0; }
.take-more > summary { cursor: pointer; color: var(--text); font-weight: 700; padding: 6px 0; }
.take-more .take-card { margin-top: 10px; }
`;
    document.head.append(style);
  }

  window.tomas = { restore, entry, cutLine, open: openTakes, finish, suggestions, layout, place, promptOf, detect, cutPieces, test: { takeAudio, lipInfo } };
})();

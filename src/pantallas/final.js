// Zona Final: ver el resultado y exportar (lienzo de Serie, artboards 11a–11d).
// Arriba la vista previa (el reproductor de capas en modo «final», dentro de la página), debajo el estado en chips,
// lo que falta o cambió en una línea, y una sola acción: Exportar video, que abre una hoja desde abajo.
// La app arma los datos (api); aquí solo se dibuja.

/** @typedef {{ text: string, tone?: "" | "done" | "warn" }} Chip */

function nodo(tag, cls, ...hijos) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const h of hijos) if (h !== null && h !== undefined && h !== false) n.append(h);
  return n;
}
function boton(cls, texto, alPulsar, etiqueta) {
  const b = nodo("button", cls, texto);
  b.type = "button";
  if (etiqueta) b.setAttribute("aria-label", etiqueta);
  b.addEventListener("click", alPulsar);
  return b;
}
const megas = (bytes) => bytes >= 1048576 ? Math.round(bytes / 1048576) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";

/** Lo que se exporta, en una línea: «video 1080p · audios · subtítulos». */
export function resumenOpciones(o) {
  const partes = [];
  if (o.video) partes.push("video " + o.calidad + "p");
  if (o.wav || o.pistas) partes.push(o.wav && o.pistas ? "mezcla y pistas" : o.wav ? "audio mezclado" : "pistas");
  if (o.srt) partes.push("subtítulos");
  if (o.xml) partes.push("XML");
  return partes.join(" · ") || "nada elegido";
}

/**
 * @param {HTMLElement} view #final-view
 * @param {{
 *   titulo: string, sub: string, formato: string, marco: HTMLIFrameElement | null,
 *   chips: Chip[], faltan: number[], textoFaltan: string, irA: (n: number) => void,
 *   cambios: string, ultima: null | { texto: string },
 *   trabajo: null | { texto: string, hecho: number, total: number }, cancelar: () => void,
 *   resultado: null | { nombre: string, tamano: number, donde: string, avisos: string[], ver?: () => void, compartir?: () => void, drive?: () => void },
 *   abrirLinea: () => void,
 *   opciones: { calidad: number, video: boolean, wav: boolean, pistas: boolean, srt: boolean, xml: boolean },
 *   cambiarOpcion: (k: string, v: boolean | number) => void,
 *   exportar: () => void, peso: string,
 * }} api
 */
export function pintarFinal(view, api) {
  // La vista previa no se vuelve a crear: sacar un iframe de la página lo recarga entero.
  let caja = view.querySelector(":scope > .final-preview");
  if (!caja || (api.marco && !caja.contains(api.marco)) || (!api.marco && caja.querySelector("iframe"))) {
    caja = nodo("div", "final-preview");
    if (api.marco) caja.append(api.marco);
    else caja.append(nodo("p", "final-empty", "Aún no hay cortes para ver."));
  }
  caja.dataset.format = api.formato;
  for (const n of [...view.children]) if (n !== caja) n.remove();
  const titulo = nodo("h2", "zone-title", "Resultado");
  titulo.id = "final-title"; titulo.tabIndex = -1;
  view.prepend(nodo("div", "zone-head final-head", nodo("div", "", titulo, nodo("p", "final-sub", api.sub))));
  if (!caja.isConnected) view.append(caja);

  const chips = nodo("div", "final-chips");
  for (const c of api.chips) { const n = nodo("span", "final-chip", c.text); n.dataset.tone = c.tone || ""; chips.append(n); }
  view.append(chips);

  if (api.faltan.length) {
    const fila = nodo("div", "final-line", nodo("span", "warn", api.textoFaltan));
    fila.id = "final-faltan";
    fila.append(boton("button ghost compact", "Ir", () => api.irA(api.faltan[0]), "Ir al corte " + api.faltan[0]));
    view.append(fila);
  }
  if (api.cambios) {
    const fila = nodo("div", "final-line", nodo("span", "warn", api.cambios));
    fila.id = "final-cambios";
    fila.append(boton("button ghost compact", "Exportar de nuevo", () => abrirHoja()));
    view.append(fila);
  }

  if (api.trabajo) {
    const pct = api.trabajo.total ? Math.min(100, Math.round(api.trabajo.hecho / api.trabajo.total * 100)) : 0;
    const barra = nodo("div", "final-bar");
    const relleno = nodo("span", "");
    relleno.style.width = pct + "%";
    barra.append(relleno);
    barra.setAttribute("role", "progressbar"); barra.setAttribute("aria-valuenow", String(pct)); barra.setAttribute("aria-valuemin", "0"); barra.setAttribute("aria-valuemax", "100");
    const t = nodo("section", "final-card", nodo("div", "final-row", nodo("b", "", api.trabajo.texto), nodo("span", "muted", pct + " %")), barra,
      nodo("div", "final-row", nodo("span", "muted", "Deja esta pantalla abierta"), boton("button ghost compact", "Cancelar", api.cancelar)));
    t.id = "final-progress";
    view.append(t);
  }

  if (api.resultado) {
    const r = api.resultado;
    const card = nodo("section", "final-card done", nodo("b", "final-file", r.nombre), nodo("p", "muted", megas(r.tamano) + " · " + r.donde));
    card.id = "final-result";
    const acciones = nodo("div", "final-actions");
    if (r.ver) acciones.append(boton("button", "▶ Ver", r.ver));
    if (r.compartir) acciones.append(boton("button", "Compartir", r.compartir));
    if (r.drive) acciones.append(boton("button", "Drive ↗", r.drive));
    if (acciones.childElementCount) card.append(acciones);
    if (r.avisos.length) {
      const d = nodo("details", "final-notes", nodo("summary", "", r.avisos.length === 1 ? "1 aviso" : r.avisos.length + " avisos"));
      for (const a of r.avisos) d.append(nodo("p", "muted", a));
      card.append(d);
    }
    view.append(card);
  }

  const filas = nodo("div", "final-list");
  filas.append(fila("Ajustar en la línea de tiempo", "›", api.abrirLinea, "final-timeline"));
  filas.append(fila("Última exportación", api.ultima ? api.ultima.texto : "ninguna"));
  filas.append(fila("Qué se exporta", resumenOpciones(api.opciones) + " ›", () => abrirHoja(), "final-what"));
  view.append(filas);

  const principal = boton("button primary final-go", api.faltan.length ? "Exportar igual" : "Exportar video", () => abrirHoja());
  principal.id = "final-export";
  principal.disabled = Boolean(api.trabajo) || !api.marco;
  view.append(principal);

  // Hoja de abajo: qué se exporta y dónde queda.
  const hoja = nodo("dialog", "final-sheet");
  hoja.id = "export-sheet";
  hoja.setAttribute("aria-labelledby", "export-sheet-title");
  const cab = nodo("div", "final-row", nodo("h3", "", "Exportar"), nodo("span", "free", "gratis · sin IA"));
  cab.querySelector("h3").id = "export-sheet-title";
  hoja.append(nodo("span", "grip"), cab);
  const o = api.opciones;
  hoja.append(
    opcion("video", "Video final", "Imagen o video, voces, narración, efectos y música en una pieza", calidad()),
    opcion("wav", "Audio mezclado", "", nodo("span", "muted", "WAV")),
    opcion("pistas", "Pistas separadas", "", nodo("span", "muted", "voces · narración · efectos · música")),
    opcion("srt", "Subtítulos", "De los diálogos y la narración", nodo("span", "muted", "SRT")),
    opcion("xml", "Línea de tiempo", "Para seguir en DaVinci Resolve o Premiere (enlaza los archivos de tu carpeta)", nodo("span", "muted", "XML")),
    nodo("div", "final-row where", nodo("span", "muted", "Guardar en"), nodo("span", "", "tu carpeta + Drive › Final")),
  );
  const ir = boton("button primary final-go", "Exportar" + (api.peso ? " · " + api.peso : ""), () => { hoja.close(); api.exportar(); });
  ir.id = "export-go";
  ir.disabled = !(o.video || o.wav || o.pistas || o.srt || o.xml);
  hoja.append(ir, boton("button ghost final-close", "Cerrar", () => hoja.close()));
  hoja.addEventListener("click", (e) => { if (e.target === hoja) hoja.close(); });
  view.append(hoja);

  function abrirHoja() { if (!api.trabajo && api.marco) hoja.showModal(); }
  function fila(texto, dato, alPulsar, id) {
    const n = alPulsar ? boton("final-item", "", alPulsar) : nodo("div", "final-item");
    if (id) n.id = id;
    n.append(nodo("span", "", texto), nodo("span", "muted", dato));
    return n;
  }
  function opcion(k, texto, sub, extra) {
    const id = "export-" + k;
    const caja = nodo("input", "");
    caja.type = "checkbox"; caja.id = id; caja.checked = Boolean(o[k]);
    caja.addEventListener("change", () => api.cambiarOpcion(k, caja.checked));
    const etiqueta = nodo("label", "", nodo("span", "", texto), sub ? nodo("small", "muted", sub) : null);
    etiqueta.htmlFor = id;
    return nodo("div", "final-option", caja, etiqueta, extra);
  }
  function calidad() {
    const s = nodo("select", "");
    s.id = "export-quality";
    s.setAttribute("aria-label", "Calidad del video");
    for (const q of [720, 1080]) { const op = nodo("option", "", "MP4 · " + q + "p"); op.value = String(q); op.selected = o.calidad === q; s.append(op); }
    s.addEventListener("change", () => api.cambiarOpcion("calidad", Number(s.value)));
    return s;
  }
  return { abrirHoja };
}

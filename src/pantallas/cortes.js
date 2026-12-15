// Paso 4 · Cortes (rediseño v3).
// Lista: cortes agrupados por escena, una fila por corte con miniatura, número, plano, segundos, qué pasa
// en una línea y chips IMG / VID / LIP. Tocar una fila abre la pantalla del corte.
// Pantalla del corte: resumen (acción y referencias) + pestañas Imagen / Video / Lipsync + secciones plegadas
// con su dato a la derecha + barra fija Copiar · Usado · acción principal.
// Todo lo de cada prompt (copiar, marcar usado, generar, notas, «Qué debe coincidir»…) sigue saliendo de
// promptBox() de la app: aquí solo se reordena, así nada deja de funcionar y siempre se puede hacer por fuera.

import { pintarDialogo } from "./dialogo.js";
import { TEXTO_ESTADO, agruparPorEscena, corteListo, palabras, pasaFiltro, pestanaInicial } from "./cortes-datos.js";

/** Lo que recuerda la lista entre un dibujo y el siguiente (marcar usado vuelve a dibujar todo). */
export const vistaCortes = { abierto: 0, pestana: "image", filtro: "all", plegado: "", vista: "lista", proyecto: "" };

const pad2 = (n) => String(n).padStart(2, "0");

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

function chip(nombre, estado, etiqueta) {
  const c = nodo("span", "piece-chip", nombre);
  c.dataset.status = estado;
  c.title = etiqueta + ": " + TEXTO_ESTADO[estado];
  return c;
}

/**
 * @param {HTMLElement} view #prompts-view
 * @param {object} api funciones de la app (ver renderPrompts en app.js)
 */
export function pintarCortes(view, api) {
  const { plan, projectId } = api;
  if (vistaCortes.proyecto !== projectId) Object.assign(vistaCortes, { abierto: 0, pestana: "image", filtro: "all", plegado: "", vista: "lista", proyecto: projectId });
  if (vistaCortes.abierto && !plan.cuts.some((c) => c.index === vistaCortes.abierto)) vistaCortes.abierto = 0;
  const ancho = api.wide();
  // En pantalla ancha siempre hay un corte a la derecha: el primero pendiente.
  if (ancho && !vistaCortes.abierto && plan.cuts.length) {
    const primero = plan.cuts.find((c) => !corteListo(api.status(c))) || plan.cuts[0];
    vistaCortes.abierto = primero.index;
    vistaCortes.pestana = pestanaInicial(api.status(primero));
  }

  const lista = pintarLista(api);
  const corte = vistaCortes.abierto ? plan.cuts.find((c) => c.index === vistaCortes.abierto) : null;
  const pantalla = corte ? pintarCorte(corte, api) : null;
  view.classList.toggle("cut-open", Boolean(pantalla));
  document.body.classList.toggle("cut-open", Boolean(pantalla));
  view.replaceChildren(nodo("div", "cortes-split", lista, pantalla));
}

function pintarLista(api) {
  const { plan } = api;
  const titulo = nodo("h2", "result-title zone-title", "Cortes");
  titulo.id = "prompts-title";
  titulo.tabIndex = -1;
  const listos = plan.cuts.filter((c) => corteListo(api.status(c))).length;
  const cabeza = nodo("div", "zone-head", titulo, nodo("span", "badge" + (listos === plan.cuts.length ? " green" : ""), listos + " de " + plan.cuts.length + " listos"));

  // Herramientas de todos los cortes, arriba y compactas.
  const herramientas = nodo("div", "cortes-tools");
  for (const pieza of api.tools()) if (pieza) herramientas.append(pieza);

  const filtros = nodo("div", "prompt-filter");
  filtros.setAttribute("role", "group");
  filtros.setAttribute("aria-label", "Filtrar cortes");
  const cuenta = { all: plan.cuts.length, pending: plan.cuts.length - listos, ready: listos };
  const nombres = { all: "Todos", pending: "Pendientes", ready: "Listos" };
  for (const f of ["all", "pending", "ready"]) {
    const b = boton("filter-chip", nombres[f] + " " + cuenta[f], () => { vistaCortes.filtro = f; api.rerender(); });
    b.dataset.filter = f;
    b.setAttribute("aria-pressed", String(vistaCortes.filtro === f));
    filtros.append(b);
  }
  const cuadricula = boton("button ghost icon-button view-toggle", "", () => { vistaCortes.vista = vistaCortes.vista === "lista" ? "cuadricula" : "lista"; api.rerender(); },
    vistaCortes.vista === "lista" ? "Ver como cuadrícula" : "Ver como lista");
  cuadricula.append(api.icon(vistaCortes.vista === "lista" ? "grid" : "list"));
  filtros.append(cuadricula);

  const cuerpo = nodo("div", "cut-groups" + (vistaCortes.vista === "cuadricula" ? " grid" : ""));
  let visibles = 0;
  for (const grupo of agruparPorEscena(plan.cuts, plan.chapters || [])) {
    const filas = grupo.cortes.filter((c) => pasaFiltro(vistaCortes.filtro, corteListo(api.status(c))));
    if (!filas.length) continue;
    visibles += filas.length;
    const inicio = grupo.cortes[0].start;
    const fin = grupo.cortes.at(-1).end;
    const cab = nodo("h3", "scene-head", nodo("span", "scene-num", grupo.numero ? "Escena " + grupo.numero : ""), nodo("span", "scene-title", grupo.titulo),
      nodo("span", "scene-time", api.timecode(inicio) + "–" + api.timecode(fin)));
    const ul = nodo("ul", "cut-rows");
    for (const c of filas) ul.append(nodo("li", "", filaCorte(c, api)));
    cuerpo.append(nodo("section", "scene-group", cab, ul));
  }
  const vacio = nodo("p", "filter-empty", vistaCortes.filtro === "ready" ? "Aún no hay cortes listos (imagen y video usados)." : "Todos los cortes están listos.");
  vacio.hidden = visibles > 0;

  const caja = nodo("section", "card cortes-list", cabeza, herramientas, filtros, cuerpo, vacio);
  const atras = nodo("div", "review-actions", api.action("Reparto", "ghost", "back", api.toCast));
  if (api.toAudio) atras.append(api.action("Siguiente: audio", "accent-outline", "mic", api.toAudio));
  caja.append(atras);
  return caja;
}

function filaCorte(c, api) {
  const e = api.status(c);
  const miniatura = nodo("span", "cut-thumb", nodo("span", "cut-thumb-num", pad2(c.index)));
  miniatura.dataset.cutThumb = c.index;
  if (api.hasImage(c)) api.thumb(c, miniatura);
  const chips = nodo("span", "piece-chips", chip("IMG", e.img, "Imagen"), chip("VID", e.vid, "Video"));
  if (api.dialogo && api.dialogo.lineas(c, false).length) chips.append(chip("DIÁ", api.dialogo.estadoCorte(c), "Diálogo"));
  if (e.lip !== "none") chips.append(chip("LIP", e.lip, "Lipsync"));
  if (e.ref) chips.append(chip("REF", "stale", "Referencias: falta una foto, un look o una ficha"));
  if (e.timing) chips.append(chip("TIEMPO", "stale", "El corte cambió de tiempos después de su prompt o su video"));
  const texto = nodo("span", "cut-row-text",
    nodo("span", "cut-row-top", nodo("b", "", pad2(c.index)), nodo("span", "cut-row-shot", c.shot), nodo("span", "cut-row-sec", api.seconds(c.duration))),
    nodo("span", "cut-row-action", c.action || ""), chips);
  const fila = boton("cut-row" + (corteListo(e) ? " ready" : ""), "", () => abrir(c, api));
  fila.append(miniatura, texto);
  fila.dataset.cutIndex = c.index;
  // Algo de este corte se está generando (sigue aunque estés en otro corte).
  if (api.busy?.(c)) fila.setAttribute("data-busy", "");
  fila.setAttribute("aria-label", "Corte " + pad2(c.index) + " · " + c.shot + " · " + api.seconds(c.duration) + " · " + chips.querySelectorAll(".piece-chip").length + " piezas: " +
    [...chips.querySelectorAll(".piece-chip")].map((n) => n.title).join(", "));
  if (vistaCortes.abierto === c.index) fila.setAttribute("aria-current", "true");
  return fila;
}

function abrir(c, api, pestana) {
  vistaCortes.abierto = c.index;
  vistaCortes.pestana = pestana || pestanaInicial(api.status(c));
  vistaCortes.plegado = "";
  api.rerender({ top: !api.wide() });
  requestAnimationFrame(() => document.getElementById("cut-screen-title")?.focus({ preventScroll: true }));
}

function cerrar(api) {
  const antes = vistaCortes.abierto;
  vistaCortes.abierto = 0;
  api.rerender({ top: false });
  requestAnimationFrame(() => {
    const fila = document.querySelector('.cut-row[data-cut-index="' + antes + '"]');
    fila?.scrollIntoView({ block: "center" });
    fila?.focus({ preventScroll: true });
  });
}

function pintarCorte(c, api) {
  const { plan } = api;
  const e = api.status(c);
  const pos = plan.cuts.indexOf(c);
  const anterior = plan.cuts[pos - 1];
  const siguiente = plan.cuts[pos + 1];
  const titulo = nodo("h2", "", "Corte " + pad2(c.index));
  titulo.id = "cut-screen-title";
  titulo.tabIndex = -1;
  const volver = boton("button ghost icon-button cut-back", "", () => cerrar(api), "Volver a la lista de cortes");
  volver.append(api.icon("back"));
  const prev = boton("button ghost icon-button", "‹", () => anterior && abrir(anterior, api), "Corte anterior");
  prev.disabled = !anterior;
  const next = boton("button ghost icon-button", "›", () => siguiente && abrir(siguiente, api), "Corte siguiente");
  next.disabled = !siguiente;
  const ver = api.verVideo ? boton("button ghost icon-button", "", () => api.verVideo(c), "Ver este corte en el video") : null;
  ver?.append(api.icon("play"));
  const cabeza = nodo("header", "cut-screen-head", volver,
    nodo("div", "cut-screen-name", titulo, nodo("span", "", c.shot + " · " + api.range(c) + " · " + api.seconds(c.duration))), ver, prev, next);

  // Pestañas con su punto de estado.
  const pestanas = [["image", "Imagen", e.img], ["animation", "Video", e.vid]];
  if (api.dialogo) pestanas.push(["dialogo", "Diálogo", api.dialogo.estadoCorte(c)]);
  if (e.lip !== "none") pestanas.push(["lipsync", "Lipsync", e.lip]);
  if (!pestanas.some(([k]) => k === vistaCortes.pestana)) vistaCortes.pestana = "image";
  const tabs = nodo("div", "cut-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Partes del corte");
  for (const [clave, nombre, estado] of pestanas) {
    const t = boton("cut-tab", "", () => { vistaCortes.pestana = clave; vistaCortes.plegado = ""; api.rerender({ top: false }); });
    t.setAttribute("role", "tab");
    t.id = "cut-tab-" + clave;
    t.setAttribute("aria-selected", String(vistaCortes.pestana === clave));
    t.setAttribute("aria-controls", "cut-panel");
    const punto = nodo("span", "tab-dot");
    punto.dataset.status = estado;
    t.append(punto, nombre);
    t.title = nombre + ": " + TEXTO_ESTADO[estado];
    tabs.append(t);
  }

  const panel = nodo("div", "cut-panel");
  panel.id = "cut-panel";
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", "cut-tab-" + vistaCortes.pestana);
  const barra = nodo("div", "cut-bar");
  // Imagen, Video y Lipsync: la generación va aquí mismo (vista previa, secciones plegadas y su barra abajo).
  // Sin ella (pruebas sueltas), el prompt reordenado como antes.
  const genera = vistaCortes.pestana !== "dialogo" && api.generar;
  let resumen = null;
  if (genera) api.generar(c, vistaCortes.pestana, panel);
  else {
    resumen = nodo("div", "cut-summary", nodo("p", "cut-summary-action", c.action || ""));
    const refs = api.refLine(c);
    if (refs) resumen.append(refs);
    if (vistaCortes.pestana === "lipsync") pintarLipsync(c, api, panel, barra);
    else if (vistaCortes.pestana === "dialogo") pintarDialogo(c, api, panel, barra);
    else pintarPrompt(c, vistaCortes.pestana, api, panel, barra);
  }

  const pantalla = nodo("section", "card cut-screen" + (genera ? " generating" : ""), cabeza, resumen, tabs, panel, genera ? null : barra);
  pantalla.id = "cut-screen";
  pantalla.setAttribute("aria-labelledby", "cut-screen-title");
  pantalla.dataset.cutIndex = c.index;
  return pantalla;
}

// Una sección plegada con su dato a la derecha. Solo una abierta a la vez.
function plegable(clave, titulo, dato, ...contenido) {
  const d = nodo("details", "fold");
  d.dataset.fold = clave;
  d.open = vistaCortes.plegado === clave;
  d.append(nodo("summary", "", nodo("span", "fold-title", titulo), nodo("span", "fold-data", dato)), nodo("div", "fold-body", ...contenido));
  d.addEventListener("toggle", () => {
    if (d.open) {
      vistaCortes.plegado = clave;
      for (const otra of d.parentElement?.querySelectorAll(":scope > details.fold[open]") || []) if (otra !== d) otra.open = false;
    } else if (vistaCortes.plegado === clave) vistaCortes.plegado = "";
  });
  return d;
}

function pintarPrompt(c, tipo, api, panel, barra) {
  const caja = api.promptBox(c, tipo);
  // Botones de la cabecera → barra fija abajo (mismos botones, mismos nombres para lectores de pantalla).
  const acciones = caja.querySelector(":scope > header .prompt-actions");
  const [principal] = [...(acciones?.querySelectorAll(".make-media") || [])].filter((b) => !/^Lipsync/.test(b.getAttribute("aria-label") || ""));
  const copiar = acciones?.querySelector('[aria-label^="Copiar prompt"]');
  const usado = acciones?.querySelector(".used-toggle");
  for (const [b, texto] of [[copiar, "Copiar"], [usado, "Usado"]]) {
    const span = b?.querySelector("span");
    if (span) span.textContent = texto;
  }
  if (principal) principal.classList.add("primary");
  barra.append(...[copiar, usado, principal].filter(Boolean));
  caja.querySelector(":scope > header")?.remove();

  // Lo que va dentro de cada sección plegada.
  const texto = caja.querySelector(":scope > .prompt-text");
  const resumenVideo = caja.querySelector(":scope > .video-summary");
  const coincidir = caja.querySelector(":scope > .match-details");
  const ficha = caja.querySelector(":scope > .prompt-sheet");
  const nota = caja.querySelector(":scope > .prompt-note");
  const datos = caja.querySelector(":scope > dl.facts");
  const voz = caja.querySelector(":scope > .music-audio");
  for (const n of caja.querySelectorAll(":scope > .prompt-refs")) if (n.querySelector(".ref-chip")) n.remove();
  for (const n of [texto, resumenVideo, coincidir, ficha, nota, datos, voz]) n?.remove();

  const estado = api.promptState(c, tipo);
  const marcas = { used: "usado ✓", stale: "cambió", copied: "copiado", pending: "" }[estado];
  const cuantas = palabras(api.promptText(c, tipo));
  const pliegues = [];
  pliegues.push(plegable("prompt", tipo === "image" ? "Prompt de imagen" : "Prompt de video", [cuantas + " palabras", marcas].filter(Boolean).join(" · "),
    ...[texto, resumenVideo, datos].filter(Boolean)));
  if (coincidir) {
    const resumen = coincidir.querySelector("summary")?.textContent || "";
    const dato = resumen.split(" · ").slice(1).join(" · ");
    const lista = [...coincidir.childNodes].filter((n) => n.nodeName !== "SUMMARY");
    const p = plegable("coincidir", "Qué debe coincidir", dato, ...lista);
    if (/revisar/.test(dato)) p.dataset.tone = "warn";
    pliegues.push(p);
  }
  const masPartes = [];
  if (ficha) masPartes.push(nodo("h4", "fold-sub", "Ficha del corte"), ...[...ficha.childNodes].filter((n) => n.nodeName !== "SUMMARY"));
  if (nota) {
    const area = nota.querySelector("textarea");
    const etiqueta = nodo("label", "fold-sub", "Nota");
    if (area) etiqueta.htmlFor = area.id;
    masPartes.push(etiqueta, ...[...nota.childNodes].filter((n) => n.nodeName !== "SUMMARY" && !(n.nodeName === "LABEL")));
  }
  const tieneNota = Boolean(nota?.querySelector("textarea")?.value.trim());
  if (masPartes.length) pliegues.push(plegable("mas", "Más", ["ficha", tieneNota ? "nota ✓" : "nota"].join(" · "), ...masPartes));
  const grupo = nodo("div", "folds", ...pliegues);
  panel.append(caja, grupo);
  // El audio del lipsync tiene su pestaña.
  if (voz) voz.remove();
}

function pintarLipsync(c, api, panel, barra) {
  const caja = api.promptBox(c, "animation");
  const lip = caja.querySelector('[aria-label^="Lipsync del corte"]');
  const voz = caja.querySelector(":scope > .music-audio") || caja.querySelector(":scope > dl.facts:last-of-type");
  const archivos = api.lipFiles(c);
  const linea = nodo("p", "prompt-files", archivos.length ? (archivos.length === 1 ? "Generado: " : archivos.length + " lipsync generados · último: ") + archivos.at(-1).file : "Aún no hay lipsync de este corte.");
  const ayuda = nodo("p", "help", api.lipHelp);
  panel.append(nodo("section", "prompt-box lip-box", linea, voz, ayuda));
  if (lip) {
    lip.classList.add("primary");
    barra.append(lip);
  }
}

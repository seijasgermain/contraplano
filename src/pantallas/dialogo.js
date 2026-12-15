// Pestaña «Diálogo» del corte (modo Serie, fase 1): las líneas del corte, quién dice cada una y cómo se dice.
// Cada línea muestra su versión para leerla (teleprompter) o la de ElevenLabs, su hueco en el corte y su audio.
// Todo se puede hacer por fuera: copiar el diálogo con formato para ElevenLabs o para leerlo y subir el audio de cada línea.

import {
  EMOCIONES, MAX_LINEAS, RITMOS, VOLUMENES, guionEleven, guionLectura, indicacionLectura, iniciales, lineaNueva,
  segundosEstimados, siguienteId, textoEleven, textoElevenAuto,
} from "../dominio/dialogo.js";

/** Lo que recuerda la pestaña entre un dibujo y el siguiente. */
export const vistaDialogo = { modo: "leer", abierta: "", corte: 0 };

const COLORES = ["#8fb8ff", "#ffb37a", "#a6d8ba", "#c9b6ff", "#f2ca8d", "#ff9aac"];
const ESTADO = { none: "falta", ready: "", stale: "cambió el texto" };
const FUENTE = { eleven: "generada", record: "grabada por ti", upload: "subida por ti" };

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

const seg = (n) => (Math.round(n * 10) / 10).toLocaleString("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " s";

/** Color fijo de cada personaje según su posición en el reparto. */
export function colorDe(id, personajes) {
  const i = personajes.findIndex((p) => p.id === id);
  return i < 0 ? "#a6a3af" : COLORES[i % COLORES.length];
}

function avatar(nombre, color) {
  const a = nodo("span", "dlg-avatar", iniciales(nombre || "?"));
  a.style.setProperty("--who", color);
  a.setAttribute("aria-hidden", "true");
  return a;
}

/**
 * @param {object} c corte
 * @param {object} api funciones de la app (api.dialogo, api.action, api.icon)
 * @param {HTMLElement} panel
 * @param {HTMLElement} barra barra fija de abajo
 */
export function pintarDialogo(c, api, panel, barra) {
  const d = api.dialogo;
  if (vistaDialogo.corte !== c.index) Object.assign(vistaDialogo, { corte: c.index, abierta: "" });
  const lineas = d.lineas(c);
  const personajes = d.personajes();
  const nombre = (id) => personajes.find((p) => p.id === id)?.name || "";
  const plan = d.huecos(c);
  const caja = nodo("section", "dlg-box");

  // Línea de tiempo del corte con el hueco de cada línea.
  const total = plan.lineas.length ? plan.lineas.at(-1).hasta - c.start : 0;
  const cabeza = nodo("div", "dlg-time-head", nodo("span", "", "Hueco de cada línea en el corte"),
    nodo("span", plan.pasa ? "dlg-over" : "", lineas.length ? (plan.lineas.some((h) => !h.medido) ? "~" : "") + seg(total) + " de " + seg(c.duration) + (plan.pasa ? "" : " ✓") : "sin líneas"));
  const barraTiempo = nodo("div", "dlg-time");
  barraTiempo.setAttribute("aria-hidden", "true");
  const largo = Math.max(c.duration, total + 0.1);
  for (const h of plan.lineas) {
    const linea = lineas.find((l) => l.id === h.id);
    const b = nodo("i", "dlg-slot" + (h.medido ? "" : " estimated"));
    b.style.left = ((h.desde - c.start) / largo * 100) + "%";
    b.style.width = Math.max(1.5, h.largo / largo * 100) + "%";
    b.style.background = colorDe(linea?.who, personajes);
    barraTiempo.append(b);
  }
  if (plan.pasa) {
    const fin = nodo("i", "dlg-end");
    fin.style.left = (c.duration / largo * 100) + "%";
    barraTiempo.append(fin);
  }
  caja.append(cabeza, barraTiempo);
  if (plan.pasa) {
    caja.append(nodo("p", "dlg-warn", "Se pasa " + seg(plan.pasa) + ". El corte no cambia solo: acorta una línea, dila más rápido o alarga el corte en la línea de cortes."));
  }

  // Ver como: para leerlo yo / para ElevenLabs.
  const modos = nodo("div", "dlg-modes");
  modos.setAttribute("role", "group");
  modos.setAttribute("aria-label", "Ver las líneas");
  for (const [clave, texto] of [["leer", "Para leerlo yo"], ["eleven", "Para ElevenLabs"]]) {
    const b = boton("dlg-mode", texto, () => { vistaDialogo.modo = clave; api.rerender(); });
    b.setAttribute("aria-pressed", String(vistaDialogo.modo === clave));
    modos.append(b);
  }
  caja.append(modos);

  // Personajes que hablan y no tienen voz.
  const sinVoz = [...new Set(lineas.map((l) => l.who).filter(Boolean))].map((id) => personajes.find((p) => p.id === id)).filter((p) => p && !p.voice?.id);
  for (const p of sinVoz) {
    const elegir = api.action("Elegir voz", "compact accent-outline", "mic", () => d.elegirVoz(p.id));
    caja.append(nodo("div", "dlg-novoice", avatar(p.name, colorDe(p.id, personajes)), nodo("span", "", p.name + " no tiene voz de ElevenLabs. Puedes elegirla o grabar sus líneas."), elegir));
  }

  const lista = nodo("ol", "dlg-lines");
  lineas.forEach((linea, pos) => lista.append(tarjeta(c, linea, pos, plan.lineas[pos], { api, d, personajes, nombre, lineas })));
  caja.append(lista);
  if (lineas.length < MAX_LINEAS) {
    const mas = boton("button ghost dlg-add", "+ Línea", () => {
      const nueva = lineaNueva(siguienteId(lineas), lineas.at(-1)?.who || d.delCorte(c)[0] || "");
      lineas.push(nueva);
      vistaDialogo.abierta = nueva.id;
      d.cambio();
      requestAnimationFrame(() => document.getElementById("dlg-text-" + nueva.id)?.focus());
    }, "Agregar una línea de diálogo");
    caja.append(mas);
  }
  // Lipsync sí o no, en cualquier momento: la boca se mueve con las líneas de este corte.
  if (d.lipsync) {
    const check = nodo("input", "");
    check.type = "checkbox";
    check.id = "dlg-lipsync-" + c.index;
    check.checked = d.lipsync.activo(c);
    check.addEventListener("change", () => d.lipsync.cambiar(c, check.checked));
    const fila = nodo("label", "check-row dlg-lipsync", check, " Lipsync en este corte: la boca se mueve con el diálogo");
    fila.htmlFor = check.id;
    caja.append(fila);
  }
  if (!lineas.length) caja.append(nodo("p", "help", "Este corte no tiene diálogo. Agrega una línea por cada intervención: quién habla, qué dice y cómo lo dice."));
  panel.append(caja);

  // Barra fija: Copiar · Teleprompter · Generar.
  const copiar = api.action("Copiar", "compact", "copy", () => {
    const texto = vistaDialogo.modo === "eleven" ? guionEleven(lineas, nombre) : guionLectura(lineas, nombre);
    d.copiar(texto, vistaDialogo.modo === "eleven" ? "Diálogo copiado con formato para ElevenLabs." : "Diálogo copiado para leerlo.");
  });
  copiar.setAttribute("aria-label", "Copiar el diálogo del corte " + c.index);
  copiar.disabled = !lineas.some((l) => l.text.trim());
  const tele = api.action("Teleprompter", "compact", "mic", () => d.grabar(c, {}));
  tele.disabled = !lineas.some((l) => l.text.trim());
  const faltan = lineas.filter((l) => l.text.trim() && d.estado(c, l).estado !== "ready");
  const pendientes = faltan.filter((l) => d.voz(l.who));
  const texto = pendientes.length ? "Generar " + pendientes.length + (pendientes.length === 1 ? " línea" : " líneas") + " · " + d.costo(pendientes) :
    faltan.length ? "Falta elegir voz" : lineas.length ? "Todo listo" : "Sin líneas";
  const generar = api.action(texto, "compact primary make-media", "spark", () => d.generar(c, pendientes));
  generar.disabled = !pendientes.length || !d.puedeGenerar();
  if (!d.puedeGenerar()) generar.title = "Falta la clave de ElevenLabs";
  barra.append(copiar, tele, generar);
}

function tarjeta(c, linea, pos, hueco, ctx) {
  const { api, d, personajes, nombre } = ctx;
  const estado = d.estado(c, linea);
  const color = colorDe(linea.who, personajes);
  const abierta = vistaDialogo.abierta === linea.id;
  const li = nodo("li", "dlg-line" + (estado.estado === "ready" ? "" : " missing") + (abierta ? " open" : ""));
  li.dataset.line = linea.id;
  li.style.setProperty("--who", color);

  const quien = nombre(linea.who) || "Sin personaje";
  let detalle;
  if (estado.estado === "ready") {
    const pasa = hueco && hueco.hasta > c.end + 0.05;
    detalle = nodo("span", pasa ? "dlg-state over" : "dlg-state ok", FUENTE[estado.fuente] + " · " + seg(estado.duracion) + (pasa ? " · se pasa" : " ✓"));
  } else {
    const est = segundosEstimados(linea);
    detalle = nodo("span", "dlg-state warn", ESTADO[estado.estado] + (est ? " · ~" + seg(est) : ""));
  }
  const cabeza = boton("dlg-line-head", "", () => { vistaDialogo.abierta = abierta ? "" : linea.id; api.rerender(); }, (abierta ? "Cerrar" : "Abrir") + " la línea " + (pos + 1) + " de " + quien);
  cabeza.setAttribute("aria-expanded", String(abierta));
  const cuerpo = nodo("span", "dlg-line-body", nodo("span", "dlg-line-top", nodo("b", "dlg-who", quien), detalle));
  if (vistaDialogo.modo === "eleven") cuerpo.append(nodo("span", "dlg-eleven", textoEleven(linea) || "· · ·"));
  else {
    cuerpo.append(nodo("span", "dlg-text", linea.text || "· · ·"));
    const ind = indicacionLectura(linea);
    if (ind) cuerpo.append(nodo("span", "dlg-how", ind));
  }
  if (hueco) cuerpo.append(nodo("span", "dlg-slot-text", "Hueco " + seg(hueco.desde) + "–" + seg(hueco.hasta).replace(" s", "") + " s"));
  cabeza.append(avatar(quien, color), cuerpo);
  li.append(cabeza);
  if (abierta) li.append(editor(c, linea, pos, hueco, estado, ctx));
  return li;
}

function campo(id, etiqueta, control) {
  control.id = id;
  const l = nodo("label", "dlg-label", etiqueta);
  l.htmlFor = id;
  return nodo("div", "dlg-field", l, control);
}

function selector(opciones, valor, alCambiar) {
  const s = nodo("select", "");
  for (const [clave, texto] of opciones) {
    const o = nodo("option", "", texto);
    o.value = clave;
    o.selected = clave === valor;
    s.append(o);
  }
  s.addEventListener("change", () => alCambiar(s.value));
  return s;
}

function editor(c, linea, pos, hueco, estado, ctx) {
  const { api, d, personajes, lineas } = ctx;
  const caja = nodo("div", "dlg-editor");
  const delCorte = d.delCorte(c);
  const opcionesQuien = [["", "Elige quién habla"], ...personajes.map((p) => [p.id, p.name + (delCorte.includes(p.id) ? "" : " (no está en el corte)")])];
  const quien = selector(opcionesQuien, linea.who, (v) => { linea.who = v; d.cambio(); });
  const texto = nodo("textarea", "");
  texto.rows = 2;
  texto.maxLength = 600;
  texto.value = linea.text;
  texto.addEventListener("input", () => { linea.text = texto.value; d.guardar(); auto.textContent = textoElevenAuto(linea) || "—"; });
  texto.addEventListener("change", () => d.cambio());
  caja.append(nodo("div", "dlg-grid", campo("dlg-who-" + linea.id, "Quién", quien)), campo("dlg-text-" + linea.id, "Qué dice", texto));

  const como = nodo("fieldset", "dlg-how-fields", nodo("legend", "", "Cómo se dice (sirve para leerla y para ElevenLabs)"));
  como.append(nodo("div", "dlg-grid three",
    campo("dlg-emo-" + linea.id, "Emoción", selector([["", "Sin indicar"], ...Object.entries(EMOCIONES).map(([k, v]) => [k, v.es])], linea.how.emocion, (v) => { linea.how.emocion = v; d.cambio(); })),
    campo("dlg-vol-" + linea.id, "Volumen", selector(Object.entries(VOLUMENES).map(([k, v]) => [k, v.es]), linea.how.volumen, (v) => { linea.how.volumen = v; d.cambio(); })),
    campo("dlg-rit-" + linea.id, "Ritmo", selector(Object.entries(RITMOS).map(([k, v]) => [k, v.es]), linea.how.ritmo, (v) => { linea.how.ritmo = v; d.cambio(); }))));
  const palabra = (clave, etiqueta, ayuda) => {
    const i = nodo("input", "");
    i.type = "text";
    i.maxLength = 60;
    i.placeholder = ayuda;
    i.value = linea.how[clave];
    i.addEventListener("change", () => { linea.how[clave] = i.value.trim(); d.cambio(); });
    return campo("dlg-" + clave + "-" + linea.id, etiqueta, i);
  };
  const nota = nodo("input", "");
  nota.type = "text";
  nota.maxLength = 300;
  nota.placeholder = "Solo para leerla: mirando atrás, sin aire…";
  nota.value = linea.nota;
  nota.addEventListener("change", () => { linea.nota = nota.value.trim(); d.cambio(); });
  como.append(nodo("div", "dlg-grid", palabra("pausa", "Pausa antes de", "una palabra de la línea"), palabra("fuerza", "Fuerza en", "una palabra de la línea")),
    campo("dlg-nota-" + linea.id, "Nota para leerla", nota));
  caja.append(como);

  // Las dos versiones.
  const leer = indicacionLectura(linea);
  caja.append(nodo("div", "dlg-version read", nodo("span", "dlg-version-name", "Para leerlo yo"), nodo("p", "", leer ? leer + " " : "", nodo("b", "", linea.text || "—"))));
  const auto = nodo("span", "", textoElevenAuto(linea) || "—");
  const eleven = nodo("textarea", "dlg-eleven-edit");
  eleven.rows = 2;
  eleven.maxLength = 800;
  eleven.placeholder = "Automático: se arma con el texto y el cómo";
  eleven.value = linea.eleven;
  eleven.addEventListener("change", () => { linea.eleven = eleven.value.trim(); d.cambio(); });
  const versionEleven = nodo("div", "dlg-version eleven", nodo("span", "dlg-version-name", "Para ElevenLabs"), nodo("p", "dlg-eleven", auto));
  versionEleven.append(campo("dlg-eleven-" + linea.id, "Cambiarlo a mano (vacío = automático)", eleven),
    nodo("p", "help", "Etiquetas en inglés entre corchetes, como las documenta ElevenLabs. «…» marca la pausa y las MAYÚSCULAS dan fuerza. Solo Eleven v4 entiende las etiquetas; con otros modelos se quitan."));
  caja.append(versionEleven);

  // Tiempo.
  const est = segundosEstimados(linea);
  if (hueco) {
    const real = estado.estado === "ready" ? estado.duracion : 0;
    const pasaCorte = hueco.hasta > c.end + 0.05;
    const t = nodo("p", "dlg-timing" + (pasaCorte ? " over" : ""), real ? "Su audio dura " + seg(real) + "." : "A su ritmo toma unos " + seg(est) + ".",
      " Va de " + seg(hueco.desde) + " a " + seg(hueco.hasta) + (pasaCorte ? ": termina después del corte (" + seg(c.end) + ")." : ", dentro del corte."));
    caja.append(t);
  }

  // Audio de la línea.
  const acciones = nodo("div", "dlg-actions");
  if (estado.estado !== "none") acciones.append(api.action("Escuchar", "compact ghost", "play", () => d.escuchar(c, linea)));
  const gen = api.action(estado.estado === "none" ? "Generar" : "Volver a generar", "compact accent-outline", "spark", () => d.generar(c, [linea]));
  gen.disabled = !linea.text.trim() || !d.voz(linea.who) || !d.puedeGenerar();
  if (!d.voz(linea.who)) gen.title = "Elige primero la voz de este personaje";
  acciones.append(gen, api.action("Grabarme", "compact ghost", "mic", () => d.grabar(c, { solo: linea.id })));
  const archivo = nodo("input", "visually-hidden");
  archivo.type = "file";
  archivo.accept = "audio/*";
  archivo.tabIndex = -1;
  archivo.setAttribute("aria-hidden", "true");
  archivo.addEventListener("change", () => { const f = archivo.files?.[0]; archivo.value = ""; if (f) d.subir(c, linea, f); });
  acciones.append(archivo, api.action("Subir audio", "compact ghost", "upload", () => archivo.click()));
  acciones.append(api.action("Copiar para ElevenLabs", "compact ghost", "copy", () => d.copiar(textoEleven(linea), "Línea copiada con formato para ElevenLabs.")));
  const quitar = api.action("Quitar línea", "compact ghost danger", "trash", () => {
    lineas.splice(pos, 1);
    d.borrarAudio(c, linea);
    vistaDialogo.abierta = "";
    d.cambio();
  });
  acciones.append(quitar);
  caja.append(acciones);
  if (estado.archivo) caja.append(nodo("p", "help", "Archivo: " + estado.archivo));
  return caja;
}

// Teleprompter de diálogo (modo Serie, fase 1): lee las líneas de un corte, cada una en su hueco de tiempo.
// Eliges a quién lees; las líneas de los demás suenan de guía (si ya tienen audio) o se muestran en gris.
// Las palabras se encienden al ritmo que entra en el hueco. Al terminar se mide cada toma y se ve si cabe.
// Se puede ensayar sin grabar. Lo grabado se guarda por línea (corte-03-linea-2-mara.wav) solo si lo eliges.

import { bordesDeVoz, indicacionLectura, palabrasEncendidas } from "../dominio/dialogo.js";
import { colorDe } from "./dialogo.js";

const COLA = 0.9;
const seg = (n) => (Math.round(n * 10) / 10).toLocaleString("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " s";

function nodo(tag, cls, ...hijos) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const h of hijos) if (h !== null && h !== undefined && h !== false) n.append(h);
  return n;
}

function boton(cls, texto, alPulsar) {
  const b = nodo("button", cls, texto);
  b.type = "button";
  b.addEventListener("click", alPulsar);
  return b;
}

/**
 * Abre el teleprompter de un corte.
 * @param {object} c corte
 * @param {{ solo?: string, sub?: string }} opciones solo = id de una línea para grabar solo esa; sub = texto bajo el título
 * @param {object} t funciones de la app: lineas, huecos, personajes, urlDeLinea, decodificar, wav, guardarToma, aviso
 */
export function abrirTeleprompter(c, opciones, t) {
  const lineas = t.lineas(c).filter((l) => l.text.trim());
  if (!lineas.length) return;
  const personajes = t.personajes();
  const nombre = (id) => personajes.find((p) => p.id === id)?.name || "Sin personaje";
  const hablan = [...new Set(lineas.map((l) => l.who))];
  const solo = lineas.find((l) => l.id === opciones.solo);
  const st = { quien: solo ? solo.who : hablan[0] || "", guia: true, ensayo: false, solo: solo?.id || "", corriendo: false, tomas: [] };

  const dlg = nodo("dialog", "dlg-prompter");
  dlg.setAttribute("aria-labelledby", "dlgp-title");
  const titulo = nodo("h2", "", "Teleprompter");
  titulo.id = "dlgp-title";
  const cerrar = boton("button ghost icon-button", "✕", () => dlg.close());
  cerrar.setAttribute("aria-label", "Cerrar el teleprompter");
  const sub = nodo("p", "help", opciones.sub || "Corte " + String(c.index).padStart(2, "0") + " · " + seg(c.start) + "–" + seg(c.end));
  const cuerpo = nodo("div", "dlgp-body");
  dlg.append(nodo("header", "dialog-head", nodo("div", "", titulo, sub), cerrar), cuerpo);
  document.body.append(dlg);
  dlg.addEventListener("close", () => { detener(true); dlg.remove(); });
  dlg.showModal();

  let rec = null; let stream = null; let raf = 0; let guias = []; let lock = null; let inicio = 0; let pasos = [];

  function preparar() {
    st.corriendo = false;
    const quien = nodo("select", "");
    quien.id = "dlgp-who";
    for (const id of hablan) {
      const o = nodo("option", "", nombre(id));
      o.value = id;
      o.selected = id === st.quien;
      quien.append(o);
    }
    quien.disabled = Boolean(st.solo);
    quien.addEventListener("change", () => { st.quien = quien.value; });
    const etiqueta = nodo("label", "dlg-label", "Leo a");
    etiqueta.htmlFor = quien.id;
    const casilla = (id, texto, clave) => {
      const i = nodo("input", "");
      i.type = "checkbox";
      i.id = id;
      i.checked = st[clave];
      i.addEventListener("change", () => { st[clave] = i.checked; empezar.lastChild.textContent = st.ensayo ? "Ensayar" : "Grabar"; });
      const l = nodo("label", "dlgp-check", i, texto);
      return l;
    };
    const mias = lineas.filter((l) => (st.solo ? l.id === st.solo : l.who === st.quien));
    const resumen = nodo("p", "help", st.solo ? "Vas a grabar una línea. La anterior suena antes como pie." :
      "Se leen las " + lineas.length + " líneas del corte en orden, cada una en su hueco. Grabas solo las de quien elijas.");
    const empezar = boton("button primary", "", () => correr());
    empezar.append(nodo("span", "", st.ensayo ? "Ensayar" : "Grabar"));
    cuerpo.replaceChildren(
      nodo("div", "dlg-field", etiqueta, quien),
      casilla("dlgp-guide", "Las otras voces suenan de guía (usa audífonos)", "guia"),
      casilla("dlgp-rehearse", "Ensayar sin grabar", "ensayo"),
      resumen,
      nodo("ul", "dlgp-preview", ...mias.map((l) => nodo("li", "", nodo("b", "", nombre(l.who) + ": "), l.text))),
      nodo("div", "dlgp-actions", empezar));
  }

  async function correr() {
    const plan = t.huecos(c);
    const orden = st.solo ? (() => { const i = lineas.findIndex((l) => l.id === st.solo); return lineas.slice(Math.max(0, i - 1), i + 1); })() : lineas;
    const base = plan.lineas.find((h) => h.id === orden[0].id)?.desde ?? c.start;
    pasos = orden.map((l) => {
      const h = plan.lineas.find((x) => x.id === l.id);
      const mia = st.solo ? l.id === st.solo : l.who === st.quien;
      return { linea: l, mia, desde: (h?.desde ?? base) - base, hasta: (h?.hasta ?? base) - base, absoluto: h?.desde ?? base, largo: h?.largo ?? 0 };
    });
    const fin = pasos.at(-1).hasta + COLA;
    if (!st.ensayo) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      } catch (error) {
        cuerpo.append(nodo("p", "status error", error.name === "NotAllowedError" ? "El navegador no tiene permiso para usar el micrófono." : "No se encontró un micrófono."));
        return;
      }
    }
    // Audios de guía de las líneas de los demás.
    guias = [];
    if (st.guia) {
      for (const p of pasos.filter((x) => !x.mia)) {
        const url = await t.urlDeLinea(c, p.linea).catch(() => null);
        if (url) guias.push({ paso: p, audio: new Audio(url), sono: false });
      }
    }
    st.corriendo = true;
    const cuenta = nodo("p", "dlgp-count", "3");
    cuerpo.replaceChildren(cuenta);
    for (const n of ["2", "1"]) { await espera(1000); if (!dlg.open) return; cuenta.textContent = n; }
    await espera(1000);
    if (!dlg.open) return;
    escenario();
    if (stream) {
      const trozos = [];
      rec = new MediaRecorder(stream);
      rec.addEventListener("dataavailable", (e) => { if (e.data.size) trozos.push(e.data); });
      rec.addEventListener("stop", () => revisar(new Blob(trozos, { type: rec?.mimeType || "audio/webm" })));
      rec.start(500);
    }
    inicio = performance.now();
    navigator.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    const tick = () => {
      const ahora = (performance.now() - inicio) / 1000;
      pintarMomento(ahora);
      for (const g of guias) if (!g.sono && ahora >= g.paso.desde) { g.sono = true; g.audio.play().catch(() => {}); }
      if (ahora >= fin) { terminar(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  const vista = {};
  function escenario() {
    vista.marca = nodo("span", st.ensayo ? "dlgp-tag rehearse" : "dlgp-tag", st.ensayo ? "ENSAYO" : "REC");
    vista.reloj = nodo("span", "dlgp-clock", "");
    vista.queda = nodo("span", "dlgp-left", "");
    vista.antes = nodo("div", "dlgp-prev");
    vista.quien = nodo("span", "dlgp-who", "");
    vista.como = nodo("p", "dlgp-how", "");
    vista.texto = nodo("p", "dlgp-now", "");
    vista.slot = nodo("i", "");
    vista.despues = nodo("div", "dlgp-next");
    vista.total = nodo("i", "");
    const parar = boton("button primary", "Detener", () => terminar());
    cuerpo.replaceChildren(
      nodo("div", "dlgp-status", vista.marca, vista.reloj, vista.queda),
      vista.antes,
      nodo("div", "dlgp-current", vista.quien, vista.como, vista.texto, nodo("div", "dlgp-slot", vista.slot)),
      vista.despues,
      nodo("div", "dlgp-total", vista.total),
      nodo("div", "dlgp-actions", parar));
    vista.actual = null;
  }

  function pintarMomento(ahora) {
    const total = pasos.at(-1).hasta + COLA;
    const i = Math.max(0, pasos.findLastIndex((p) => p.desde <= ahora + 0.001));
    const p = pasos[i];
    vista.reloj.textContent = seg(p.absoluto + Math.max(0, ahora - p.desde));
    vista.queda.textContent = ahora <= p.hasta ? "quedan " + seg(Math.max(0, p.hasta - ahora)) : "fin del hueco";
    vista.queda.classList.toggle("late", ahora > p.hasta);
    vista.total.style.width = Math.min(100, ahora / total * 100) + "%";
    if (vista.actual !== p) {
      vista.actual = p;
      const anterior = pasos[i - 1];
      vista.antes.replaceChildren(...(anterior ? [nodo("span", "", nombre(anterior.linea.who) + (guias.some((g) => g.paso === anterior) ? " · suena su voz" : "")), nodo("p", "", anterior.linea.text)] : []));
      vista.quien.textContent = nombre(p.linea.who).toUpperCase() + (p.mia ? " · tu línea" : guias.some((g) => g.paso === p) ? " · suena su voz" : " · no la grabas");
      vista.quien.style.color = colorDe(p.linea.who, personajes);
      vista.como.textContent = indicacionLectura(p.linea);
      vista.palabras = p.linea.text.split(/(\s+)/).map((w) => nodo("span", /\s/.test(w) ? "" : "w", w));
      vista.texto.replaceChildren(...vista.palabras);
      vista.texto.classList.toggle("other", !p.mia);
      const sig = pasos[i + 1];
      vista.despues.replaceChildren(...(sig ? [nodo("span", "", "Después · " + nombre(sig.linea.who)), nodo("p", "", sig.linea.text)] : [nodo("span", "", "Fin del corte")]));
    }
    const palabras = vista.palabras.filter((n) => n.className.startsWith("w"));
    const encendidas = palabrasEncendidas(palabras.length, ahora - p.desde, Math.max(0.3, p.hasta - p.desde));
    palabras.forEach((n, k) => { n.className = k < encendidas ? "w on" : "w"; });
    vista.slot.style.width = Math.min(100, Math.max(0, (ahora - p.desde) / Math.max(0.3, p.hasta - p.desde) * 100)) + "%";
    vista.slot.classList.toggle("late", ahora > p.hasta);
  }

  function detener(cerrando) {
    cancelAnimationFrame(raf);
    for (const g of guias) g.audio.pause();
    guias = [];
    lock?.release().catch(() => {});
    lock = null;
    if (cerrando) st.cerrado = true;
    if (rec && rec.state !== "inactive") rec.stop();
    for (const tr of stream?.getTracks() || []) tr.stop();
    stream = null;
  }

  function terminar() {
    const duro = (performance.now() - inicio) / 1000;
    st.duro = duro;
    detener(false);
    if (st.ensayo || !rec) {
      rec = null;
      const mias = pasos.filter((p) => p.mia);
      cuerpo.replaceChildren(nodo("p", "dlgp-done", "Ensayo terminado."),
        nodo("p", "help", mias.length ? "Tus líneas tenían " + mias.map((p) => seg(p.hasta - p.desde)).join(", ") + " de hueco." : ""),
        nodo("div", "dlgp-actions", boton("button", "Volver", () => preparar())));
    }
  }

  async function revisar(blob) {
    rec = null;
    if (st.cerrado || !dlg.isConnected) return;
    cuerpo.replaceChildren(nodo("p", "help", "Midiendo la toma…"));
    let buffer;
    try { buffer = await t.decodificar(blob); } catch (error) { cuerpo.replaceChildren(nodo("p", "status error", error.message), nodo("div", "dlgp-actions", boton("button", "Volver", () => preparar()))); return; }
    const mono = buffer.getChannelData(0);
    st.tomas = pasos.filter((p) => p.mia).map((p, k, mias) => {
      const siguienteMia = mias[k + 1];
      const hasta = Math.min(buffer.duration, siguienteMia ? siguienteMia.desde : p.hasta + COLA);
      const bordes = bordesDeVoz(mono, buffer.sampleRate, Math.max(0, p.desde - 0.25), hasta);
      return { paso: p, bordes, duracion: bordes ? bordes[1] - bordes[0] : 0, hueco: p.hasta - p.desde, guardar: Boolean(bordes) };
    });
    const lista = nodo("ul", "dlgp-review");
    for (const toma of st.tomas) {
      const pasa = toma.duracion - toma.hueco;
      const casilla = nodo("input", "");
      casilla.type = "checkbox";
      casilla.checked = toma.guardar;
      casilla.disabled = !toma.bordes;
      casilla.addEventListener("change", () => { toma.guardar = casilla.checked; });
      const escuchar = boton("button compact ghost", "Escuchar", () => {
        const url = URL.createObjectURL(t.wav(buffer, toma.bordes[0], toma.bordes[1]));
        const a = new Audio(url);
        a.addEventListener("ended", () => URL.revokeObjectURL(url));
        a.play().catch(() => {});
      });
      escuchar.disabled = !toma.bordes;
      lista.append(nodo("li", "", nodo("label", "dlgp-check", casilla, nombre(toma.paso.linea.who) + ": " + toma.paso.linea.text),
        nodo("span", !toma.bordes ? "dlg-state warn" : pasa > 0.1 ? "dlg-state over" : "dlg-state ok",
          !toma.bordes ? "no se oyó voz" : seg(toma.duracion) + " de " + seg(toma.hueco) + (pasa > 0.1 ? " · se pasa " + seg(pasa) : " ✓")), escuchar));
    }
    const guardar = boton("button primary", "Guardar las marcadas", async () => {
      guardar.disabled = true;
      let n = 0;
      for (const toma of st.tomas.filter((x) => x.guardar && x.bordes)) {
        await t.guardarToma(c, toma.paso.linea, t.wav(buffer, toma.bordes[0], toma.bordes[1]), toma.duracion);
        n++;
      }
      t.aviso(n ? (n === 1 ? "Toma guardada." : n + " tomas guardadas.") + " Cada línea queda como su propio archivo." : "No se guardó ninguna toma.");
      dlg.close();
    });
    cuerpo.replaceChildren(nodo("p", "dlgp-done", "Tus tomas"),
      nodo("p", "help", "Se mide desde que empiezas a hablar hasta que terminas. Si se pasa, puedes repetir, guardarla igual y alargar el corte, o acortar el texto."),
      lista, nodo("div", "dlgp-actions", boton("button", "Repetir", () => preparar()), guardar));
  }

  preparar();
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
